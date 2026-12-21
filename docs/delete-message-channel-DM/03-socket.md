# Phase 3 - Socket: đồng bộ đa tab của chính mình

> Kết quả mong đợi: A xóa ở tab 1 → tab 2 của A cũng trống; B không bị ảnh hưởng (không nhận event).

---

## 1. Event

Server: `channel.events.ts` → hàm emit tới room `user:{userId}` (giống `emitChannelLinkUpdated`):

```ts
export const emitChannelCleared = (userId: bigint, payload: {
  channelId: string
  clearedUpToMessageId: string | null
}) => {
  emitToUser(userId, 'channel_cleared', payload)
}
```

Gọi trong `clearConversationController` sau transaction, cho **mọi tab** của user đó (cùng room).

## 2. Payload type client

`src/Hooks/events.ts`:

```ts
export type ChannelClearedPayload = {
  channelId: string;
  clearedUpToMessageId: string | null;
};
```

Thêm vào map sự kiện và `SOCKET_LISTEN_EVENT.CHANNEL_CLEARED = "channel_cleared"`.

## 3. Handler

`useSocketChannel.ts`:

- `["messageChannel", channelId]` → invalidate (tab khác refetch → rỗng).
- `["friendsChannels"]` → invalidate (preview sidebar).
- Không toast cho chính mình (đã toast ở tab thao tác).
- Trong `useChannelSocket`/`DirectChat`: nếu đang mở channel đó → `setMessages([])`.

## 4. Bỏ qua event cho tin đã ẩn

Client cần biết mốc ẩn để các handler reaction/pin/edit không làm hiện lại tin cũ:

- Lưu mốc vào `useChannelStore` (per channel hoặc chỉ channel đang mở) khi fetch messages trả về `clearedUpToMessageId` (nếu server trả kèm), hoặc khi nhận `channel_cleared`.
- Trong handler: `if (BigInt(payload.messageId) <= clearedId) return;`.

> Cách đơn giản hơn: message list luôn refetch từ server (đã lọc), handler chỉ cần bỏ qua khi messageId không có trong `messages` hiện tại.

## 5. Định nghĩa hoàn thành

- [ ] Tab 1 xóa → tab 2 trống trong vài giây.
- [ ] B không nhận `channel_cleared` (kiểm tra Network/Socket).
- [ ] Tin mới ở B (hoặc A) hiện đúng ở cả hai tab A.
- [ ] tsc + eslint pass client/server.
