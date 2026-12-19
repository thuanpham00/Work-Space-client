# Phase 2 - Server: socket `workspace_closed`

> Kết quả mong đợi: mọi member ACTIVE (đang online) của workspace nhận event `workspace_closed` ngay khi owner đóng workspace, đồng bộ mọi tab / thiết bị.

---

## 1. Event design

| Thuộc tính | Giá trị |
|---|---|
| Tên event | `workspace_closed` |
| Room | `user:{id}` (qua `emitToUser`) - không dùng room workspace vì user có thể đang ở tab khác |
| Người nhận | Toàn bộ `WorkspaceMember` có `status = ACTIVE` (kể cả owner - đồng bộ tab khác của owner) |
| Lọc online | `isUserOnline` trước khi emit (không spam socket cho user offline) |

Payload:

```ts
{
  workspaceId: string
  workspaceName: string | null
  closedById: string
  closedByName: string
}
```

## 2. Hàm emit

`server/src/socket/events/workspace.events.ts`, thêm:

```ts
/**
 * Bắn socket `workspace_closed` tới toàn bộ member ACTIVE của workspace vừa đóng.
 *
 * Không dùng room workspace vì user đang ở sidebar / tab khác cũng phải biết.
 * Workspace đã bị đánh cờ `deletedAt` nên context (tên, người đóng) truyền vào
 * từ kết quả `closeWorkspace` thay vì query lại workspace.
 */
export const emitWorkspaceClosed = async (params: {
  workspaceId: bigint
  workspaceName: string | null
  actorId: bigint
}): Promise<void> => {
  try {
    const [actor, members] = await Promise.all([
      getUserBrief(params.actorId),
      databaseServices.prisma.workspaceMember.findMany({
        where: { workspaceId: params.workspaceId, status: MemberStatus.ACTIVE },
        select: { userId: true }
      })
    ])

    const payload: WorkspaceClosedPayload = {
      workspaceId: params.workspaceId.toString(),
      workspaceName: params.workspaceName,
      closedById: actor.id,
      closedByName: actor.name
    }

    for (const member of members) {
      if (!(await isUserOnline(Number(member.userId)))) continue
      emitToUser(member.userId, 'workspace_closed', payload)
    }
  } catch (err) {
    console.error('[workspace.events] emitWorkspaceClosed thất bại:', err)
  }
}
```

> `getUserBrief` lấy từ `redis.services`, `isUserOnline` từ `presence.services`, `emitToUser` từ `utils.events` - giống các hàm đã có trong file này. Ở `emitChannelDeleted` server không lọc online; tuỳ quy ước team, có thể bỏ bước `isUserOnline` cho đồng nhất với channel.

## 3. Gọi từ controller

Trong `closeWorkspaceController` (phase 1), gọi **sau** khi service thành công, **trước** khi `res.json`:

```ts
await emitWorkspaceClosed({
  workspaceId: BigInt(workspaceId),
  workspaceName: result.workspaceName,
  actorId: BigInt(actorId)
})
```

## 4. Definition of done

- [ ] OWNER đóng workspace → member ACTIVE online khác tab nhận `workspace_closed`.
- [ ] Payload có `workspaceId`, `workspaceName`, `closedById`, `closedByName`.
- [ ] Owner tab vừa bấm cũng nhận event (idempotent, không lỗi).
- [ ] Lỗi emit không làm rollback transaction đã commit (try/catch bao ngoài).
