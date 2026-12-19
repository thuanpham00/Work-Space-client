# Phase 1 - Server: schema, service, controller, route đóng workspace

> Kết quả mong đợi: `DELETE /workspaces/:workspaceId` hoạt động với OWNER, workspace + toàn bộ channel active bị đánh cờ `deletedAt`, mọi API đọc đều trả 404/403 cho workspace đã đóng.

---

## 1. Schema

`server/prisma/schema.prisma`, model `Workspace` (~ dòng 200):

```prisma
model Workspace {
  // ... field hiện có
  // Soft delete: đóng workspace chỉ đánh cờ, mọi query đọc phải lọc deletedAt: null.
  deletedAt   DateTime? @map("deleted_at")
  deletedById BigInt?   @map("deleted_by_id")

  @@index([deletedAt])
}
```

## 2. Migration

Tạo tay thư mục `server/prisma/migrations/20261216_add_workspace_soft_delete/migration.sql` (cùng khuôn `20261213_add_channel_soft_delete`):

```sql
-- Soft delete cho workspace (đóng workspace): đánh cờ thay vì xóa hẳn data.
ALTER TABLE "workspaces" ADD COLUMN "deleted_at" TIMESTAMP(3);
ALTER TABLE "workspaces" ADD COLUMN "deleted_by_id" BIGINT;

CREATE INDEX "workspaces_deleted_at_idx" ON "workspaces"("deleted_at");
```

Sau đó `npx prisma generate` (và apply SQL bằng `prisma db execute` nếu `migrate dev` lỗi shadow database như ghi chú ở kick-member).

---

## 3. Service: `workspaceServices.closeWorkspace(workspaceId, actorId)`

Vị trí: `server/src/services/workspace.services.ts`, đặt sau `updateWorkspace`.

Chữ ký:

```ts
async closeWorkspace(workspaceId: bigint, actorId: bigint)
```

Logic theo thứ tự (khuôn theo `channelServices.closeChannel`):

1. `workspace.findFirst({ where: { id: workspaceId, deletedAt: null }, select: { id, name, ownerId, members: { where: { userId: actorId }, select: { role, status } }, channels: { where: { deletedAt: null }, select: { id: true } } } })`
   - không tồn tại / đã đóng → 404 `Workspace không tồn tại`.
2. Kiểm tra owner: `workspace.ownerId === actorId` HOẶC member có `role = OWNER && status = ACTIVE`. Không phải → 403 `Chỉ owner workspace được đóng workspace`.
3. `const now = new Date()`
4. Transaction:

```ts
await databaseServices.prisma.$transaction(async (tx) => {
  await tx.workspace.update({
    where: { id: workspaceId },
    data: { deletedAt: now, deletedById: actorId }
  })

  // Đóng toàn bộ channel active của workspace: mọi query channel chỉ lọc
  // channel.deletedAt nên không làm bước này thì user vẫn dùng được API channel.
  await tx.channel.updateMany({
    where: { workspaceId, deletedAt: null },
    data: { deletedAt: now, deletedById: actorId }
  })
})
```

5. Sau commit, dọn Redis cho từng channel đã đóng:

```ts
for (const channel of workspace.channels) {
  const channelIdStr = channel.id.toString()
  await invalidateUnread(channelIdStr)
  await removeActiveChannel(channelIdStr)
  await invalidateChannelMembers(channel.id)
  await invalidateChannelPermissionContext(channel.id)
}
```

6. Return:

```ts
{
  workspaceId: workspaceId.toString(),
  workspaceName: workspace.name,
  deletedById: actorId.toString(),
  closedChannelIds: workspace.channels.map((c) => c.id.toString())
}
```

> Không chạy `syncWorkspaceMember`, không đụng `WorkspaceMember`, `ChannelMember`, `Message`, `ChannelReadState`.

---

## 4. Controller + route

`server/src/controllers/workspace.controller.ts`:

```ts
export const closeWorkspaceController = async (req: AuthenticatedRequest, res: Response) => {
  const { workspaceId } = req.params as WorkspaceIdParams
  const { user_id: actorId } = req.decode_authorization as TokenPayload

  const result = await workspaceServices.closeWorkspace(BigInt(workspaceId), BigInt(actorId))

  await emitWorkspaceClosed({
    workspaceId: BigInt(workspaceId),
    workspaceName: result.workspaceName,
    actorId: BigInt(actorId)
  })

  const response: ApiResponse<typeof result> = {
    message: 'Đóng workspace thành công',
    data: result
  }

  res.json(response)
}
```

`server/src/routes/workspace.routes.ts` - khai báo **trước** `router.use('/categories', categoryChannelRoutes)`:

```ts
// Đóng workspace (soft delete) - chỉ OWNER workspace.
router.delete(
  '/:workspaceId',
  accessTokenValidator,
  validateParams(workspaceIdParamSchema),
  workspaceOwnerValidator,
  asyncHandler(closeWorkspaceController)
)
```

---

## 5. Lọc `deletedAt: null` - các điểm BẮT BUỘC

| File | Chỗ | Sửa |
|---|---|---|
| `middlewares/workspace.middlewares.ts` | `checkActiveMembershipValidator` (~30) | `findUnique` → `findFirst` với `where: { id, deletedAt: null }` |
| `middlewares/workspace.middlewares.ts` | `workspaceOwnerValidator` (~106) | thêm `deletedAt: null` vào where |
| `middlewares/channel.middlewares.ts` | lookup workspace theo category (~196) | thêm `deletedAt: null` |
| `services/workspace.services.ts` | `getWorkspacesOfUser` (~259) | where thêm `deletedAt: null` |
| `services/workspace.services.ts` | `getWorkSpaceDetail` (~318) | `findUnique` → `findFirst` + `deletedAt: null` |
| `services/workspace.services.ts` | `getWorkspaceMembersTree` (~396) | thêm `deletedAt: null` |
| `services/workspace.services.ts` | `updateWorkspace` (~517) | thêm `deletedAt: null` |
| `services/categoryChannel.services.ts` | (~26, ~79) | thêm `deletedAt: null` |
| `socket/events/workspace.events.ts` | (~59, ~105) | thêm `deletedAt: null` |
| `socket/events/channel.events.ts` | `workspace.findUnique` (~352) | thêm `deletedAt: null` |
| Các service invite/request/sidebar có query workspace | rà `prisma.workspace.find` | thêm `deletedAt: null` nếu dùng để cấp quyền / hiển thị |

Nguyên tắc: mọi `workspace.find*` dùng để **cấp quyền hoặc hiển thị** đều phải lọc `deletedAt: null`; chỉ query nội bộ sau khi đã chặn quyền (vd đếm member để emit) mới được bỏ qua.

> `workspaceOwnerValidator` đã trả 404 cho workspace đã đóng thì route `DELETE` sẽ trả 404 khi gọi lần 2 → chặn đóng 2 lần ở tầng middleware, service vẫn check lại.

---

## 6. Definition of done

- [ ] `prisma generate` chạy, DB có cột `workspaces.deleted_at`, `workspaces.deleted_by_id`.
- [ ] OWNER gọi `DELETE /workspaces/:id` → 200, workspace + channel đều có `deleted_at`.
- [ ] MEMBER gọi → 403; workspace không tồn tại / đã đóng → 404.
- [ ] `GET /workspaces`, `GET /workspaces/:id` không còn trả workspace đã đóng.
- [ ] API channel của channel thuộc workspace đã đóng → 404.
- [ ] `npx tsc --noEmit` + eslint pass phía server.
