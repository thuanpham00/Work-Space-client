# Phase 2 - Server: socket + notification

> Kết quả mong đợi: người bị kick nhận event riêng và bị gỡ khỏi UI ngay; các member còn lại refresh danh sách; có notification trong chuông.

---

## 1. Notification type

`server/prisma/schema.prisma` → `enum NotificationType`:

```prisma
CHANNEL_MEMBER_KICKED @map("channel_member_kicked")
```

Chạy migration sau khi sửa schema.

## 2. Payload

`server/src/socket/events/channel.events.ts`:

```ts
/** User bị kick khỏi channel (gửi riêng người bị kick qua room `user:{id}`) */
export interface ChannelMemberKickedPayload extends ChannelEventBase {
  type: 'member'
  userId: string
  kickedById: string
  kickedByName: string
}
```

## 3. Emit

Trong `notifyChannelMemberKicked`:

```ts
emitToUser(params.targetUserId, 'channel_member_kicked', {
  ...ctx,
  type: 'member',
  userId: params.targetUserId.toString(),
  kickedById: actor.id,
  kickedByName: actor.name
})
```

Với các member còn lại: tái dùng `emitChannelMembersUpdated({ channelId, eventName: 'channel_member_removed' })` (D10) — nó tự lấy member ACTIVE (sau khi kick người kia đã thành LEFT) và emit từng user kèm role của chính họ. Payload giống `channel_updated`, không có tên người bị xóa → client chỉ invalidate, không toast.

Vì sao dùng room `user:{id}` chứ không phải `channel:{id}`: người dùng có thể không mở channel (ở sidebar) vẫn phải biết mình bị kick.

## 4. Notification

Trong controller sau khi service thành công:

```ts
await notifyChannelMemberKicked({
  channelId: BigInt(channelId),
  targetUserId: BigInt(userId),
  actorId: BigInt(actorId)
})
```

Theo mẫu `notifyChannelMemberRoleUpdated` hiện có: tạo row `Notification` type `CHANNEL_MEMBER_KICKED`, title kiểu `Bạn đã bị xóa khỏi kênh {name}`, body nêu tên người kick, `channelId`, `workspaceId`, `actorId`.

Lưu ý: notification có FK `channelId` với `onDelete: Cascade` — ổn với kick vì channel còn tồn tại.

## 5. Checklist

- [x] Enum `CHANNEL_MEMBER_KICKED` + migration (thêm tay bằng `prisma db execute` vì lịch sử migration cũ lỗi ở shadow DB)
- [x] Type `ChannelMemberKickedPayload`
- [x] `notifyChannelMemberKicked` (tự emit `channel_member_kicked` cho người bị kick)
- [x] `channel_member_removed` cho member còn lại qua `emitChannelMembersUpdated`
- [x] Controller gọi emit + notify
