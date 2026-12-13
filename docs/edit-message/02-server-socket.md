# Phase 2 - Server: đồng bộ socket `message_edited`

> Mục tiêu: bắn sự kiện `message_edited` tới room `channel:{channelId}` để mọi user đang mở kênh thấy nội dung mới ngay.

---

## 2.1 Payload

Trong `server/src/socket/events/channel.events.ts`, đặt cạnh `MessageRecalledPayload`:

```ts
/**
 * Payload của `message_edited`.
 *
 * Gửi kèm content mới để client cập nhật thẳng vào list,
 * không cần refetch lại cả trang tin nhắn.
 */
export interface MessageEditedPayload {
  channelId: string
  messageId: string
  content: string
  /** ISO string của Message.updatedAt sau khi update. */
  updatedAt: string
  /** Người sửa (luôn là sender của tin nhắn). */
  senderId: string
}
```

## 2.2 Hàm emit

```ts
/**
 * Bắn socket `message_edited` tới room `channel:{channelId}`.
 *
 * Cùng lý do với recall/reaction: chỉ user đang mở channel cần thấy tin đổi ngay.
 * KHÔNG đi qua `receive_message` → không tăng unread, không tạo preview.
 */
export const emitMessageEdited = (channelId: bigint, payload: MessageEditedPayload): void => {
  const io = getIO()
  if (!io) return

  io.to(Socket_Room.channel(channelId.toString())).emit('message_edited', payload)
}
```

## 2.3 Gọi từ controller

Đã nối ở phase 1 (`emitMessageEdited` trong `editMessageController`) - chú ý `senderId` phải là string:

```ts
emitMessageEdited(BigInt(channelId), {
  channelId: result.channelId,
  messageId: result.messageId,
  content: result.content,
  updatedAt: result.updatedAt,
  senderId: userId.toString()
})
```

## Ghi chú thiết kế

- Không emit `receive_message` để tránh tăng unread / tạo preview sai.
- Client tự bỏ qua echo của chính mình nếu đã optimistic (phase 4), hoặc update idempotent theo `messageId`.
- Nếu sau này cần hiển thị "(đã chỉnh sửa)" thì dựa vào `updatedAt > createdAt`.

## Checklist

- [x] `MessageEditedPayload`
- [x] `emitMessageEdited`
- [x] Controller gọi emit với `senderId` string
