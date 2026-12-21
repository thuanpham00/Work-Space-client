# Tin nhắn chờ - Phase 2: Socket, unread & badge

> Repo: server + client. Kết quả: request mới tới realtime, badge đếm đúng, không lẫn unread chat chính.

---

## 1. Unread tách kênh

Hiện unread tổng hợp qua Redis và đẩy vào sidebar. Request chờ cần **không** tính vào badge chat chính.

Hướng làm:
- Khi receiver member có `dmRequestStatus = PENDING`, `incrementUnreadForChannel` cho receiver **bỏ qua** (hoặc cộng vào key riêng `unread:request:{userId}`).
- Khi accept: chuyển số unread request vào unread chat chính (hoặc reset 0 và để tin cũ đọc bình thường).
- Khi decline: xoá unread request.

Đọc lại `unread` trong `channel.services.ts` và aggregator Redis trước khi code - hiện `getAllChannelsFriends` đọc `ChannelReadState.lastReadMessageId`.

## 2. Socket events

| Event | Room | Payload |
|---|---|---|
| `dm_request_received` | `user:{receiverId}` | `{ channelId, sender: { id, username, fullName, avatar }, firstMessage: {...}, count? }` |
| `dm_request_resolved` | `user:{senderId}` (và `user:{receiverId}` cho tab khác) | `{ channelId, status: 'ACCEPTED' \| 'DECLINED' }` |

- Gửi cho receiver mọi tab → badge + list cập nhật.
- Gửi cho sender khi bị xử lý → sender biết trạng thái (không cần hiện "bị từ chối" rõ ràng, chỉ có thể đổi UI).

## 3. Client store

`src/store/requestStore.ts` (mới) hoặc thêm vào `unreadStore`:

```ts
pendingRequests: DMRequestItem[];
requestCount: number;
upsertRequest: (r: DMRequestItem) => void;
removeRequest: (channelId: string) => void;
```

- Khởi tạo từ API list khi mở tab.
- Socket cập nhật.
- Không persist (như conversationStore) hoặc persist count để badge đúng khi reload - chọn persist count.

## 4. Badge

- Icon "Tin nhắn chờ" ở đâu: tab trong Friends + nút profile → cùng đọc `requestCount`.
- Badge cap "99+".
- Socket `dm_request_received` tăng, `dm_request_resolved` giảm.

## 5. Định nghĩa hoàn thành

- [ ] Request mới tới nảy badge ngay, không tăng badge chat chính.
- [ ] Đa tab: mở 2 tab, 1 tab accept → tab kia cập nhật.
- [ ] Accept/decline làm badge giảm đúng.
- [ ] F5 vẫn đúng số.
- [ ] tsc + eslint pass.
