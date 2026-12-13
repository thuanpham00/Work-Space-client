# Phase 1 - Server: service, controller, route kick

> Kết quả mong đợi: `DELETE /channels/:channelId/members/:userId` hoạt động, ghi `ChannelMember.status = LEFT`, trả về payload chuẩn, có phân quyền ở middleware + service.

---

## 1. Middleware

Tái sử dụng, không tạo mới:

- `channelMemberValidator` → resolve `req.channelMember.role` của người thao tác.
- `requireChannelAdmin` → chặn MEMBER (chỉ OWNER/ADMIN đi tiếp).
- `validateParams(channelIdAndUserIdParamSchema)` → validate `channelId`, `userId` là số.

Ma trận quyền chi tiết (actor vs target) kiểm trong service vì middleware không biết target role.

## 2. Service: `channelServices.kickChannelMember`

Vị trí: `server/src/services/channel.services.ts`, đặt cạnh `updateChannelMemberRole`.

Chữ ký đề xuất:

```ts
async kickChannelMember(channelId: bigint, targetUserId: bigint, actorId: bigint)
```

Logic theo thứ tự:

1. `channel.findUnique({ where: { id: channelId }, select: { id, name, workspaceId, type } })`
   - không tồn tại → 404 `Channel không tồn tại`.
   - `type === DM` → 400 `Không thể kick thành viên trong hội thoại trực tiếp`.
2. Tự kick → 400 `Không thể tự kick chính mình` (chưa có chức năng rời kênh; OWNER chỉ có thể đóng kênh ở feature sau).
3. Lấy actor + target bằng 1 query `channelMember.findMany({ where: { channelId, userId: { in: [actorId, targetUserId] } }, select: { userId, role, status } })`.
4. Kiểm tra target:
   - không tồn tại hoặc `status !== ACTIVE` → 404 `Thành viên channel không tồn tại hoặc không active`.
   - `target.role === OWNER` → 400 `Không thể kick chủ kênh`.
   - `targetUserId === workspace.ownerId` → 400 `Không thể kick chủ workspace` (lấy `workspace.ownerId` trong query channel ở bước 1: `select: { id, name, workspaceId, type, workspace: { select: { ownerId: true } } }`).
5. Kiểm tra quyền:
   - actor `OWNER` → kick được `ADMIN`/`MEMBER`.
   - actor `ADMIN` → chỉ kick được `MEMBER`, ngược lại 403.
   - actor `MEMBER` → 403 (middleware đã chặn, service vẫn check lại phòng thủ).
6. Ghi DB trong transaction và đồng bộ membership workspace:

```ts
await databaseServices.prisma.$transaction(async (tx) => {
  await tx.channelMember.update({
    where: { channelId_userId: { channelId, userId: targetUserId } },
    // Reset role về MEMBER: bị kick/rời xong là mất quyền, được mời lại thì vào với vai trò mặc định.
    data: { status: MemberStatus.LEFT, role: ChannelMemberRole.MEMBER }
  })

  // Choke point chung của mọi flow đổi membership channel.
  // Hết channel ACTIVE trong workspace → WorkspaceMember chuyển LEFT (giữ row audit).
  if (channel.workspaceId) {
    await syncWorkspaceMember(tx, channel.workspaceId, targetUserId, channelId)
  }
})
```

Hệ quả: bị kick khỏi kênh cuối cùng = mất quyền truy cập workspace (row `workspace_members` vẫn còn với `status = LEFT`). Khi được mời lại vào kênh, `syncWorkspaceMember` sẽ đưa về `ACTIVE`.

7. Invalidate cache (giống `updateChannelMemberRole`):

```ts
await invalidateChannelPermissionContext(channelId, targetUserId)
await invalidateChannelMembers(channelId)
```

8. Return:

```ts
{
  channelId: channelId.toString(),
  channelName: channel.name,
  workspaceId: channel.workspaceId ? channel.workspaceId.toString() : null,
  userId: targetUserId.toString(),
  kickedById: actorId.toString()
}
```

> Không đụng `ChannelReadState`, `WorkspaceMember`, `Message`. Unread của người bị kick sẽ tự biến mất khi họ không còn là member ACTIVE (API unread chỉ trả channel còn membership).

## 3. Controller

`server/src/controllers/channel.controller.ts`:

```ts
export const kickChannelMemberController = async (req: AuthenticatedRequest, res: Response) => {
  const { channelId, userId } = req.params as ChannelIdAndUserIdParams
  const { user_id: actorId } = req.decode_authorization as TokenPayload

  const result = await channelServices.kickChannelMember(BigInt(channelId), BigInt(userId), BigInt(actorId))

  emitChannelMembersUpdated({
    channelId: BigInt(channelId),
    eventName: 'channel_member_removed'
  })

  await notifyChannelMemberKicked({
    channelId: BigInt(channelId),
    targetUserId: BigInt(userId),
    actorId: BigInt(actorId)
  })

  const response: ApiResponse<typeof result> = {
    message: 'Kick thành viên khỏi channel thành công',
    data: result
  }
  res.json(response)
}
```

## 4. Route

`server/src/routes/channel.routes.ts`, đặt cạnh route `members/:userId/role`:

```ts
// Channel OWNER/ADMIN kick thành viên (OWNER: ADMIN/MEMBER, ADMIN: MEMBER)
router.delete(
  '/:channelId/members/:userId',
  accessTokenValidator,
  validateParams(channelIdAndUserIdParamSchema),
  channelMemberValidator,
  requireChannelAdmin,
  asyncHandler(kickChannelMemberController)
)
```

## 5. Checklist

- [x] Service `kickChannelMember` + return type
- [x] Controller `kickChannelMemberController`
- [x] Route `DELETE /:channelId/members/:userId`
- [ ] Test thủ công: OWNER kick ADMIN ✅, OWNER kick MEMBER ✅, ADMIN kick MEMBER ✅, ADMIN kick ADMIN ❌ 403, kick OWNER ❌ 400, MEMBER kick ❌ 403, tự kick ❌ 400, kick DM ❌ 400
