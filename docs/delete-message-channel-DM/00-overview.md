# Xóa cuộc trò chuyện DM (delete-message-channel-DM)

> Mục tiêu: "Xóa cuộc trò chuyện" kiểu WhatsApp - A xóa thì bên A trống, B vẫn còn đủ lịch sử.
> Khi B (hoặc A) nhắn tin mới, cả hai tiếp tục từ đó: A thấy tin mới là tin đầu tiên,
> B thấy tin mới nối tiếp lịch sử cũ.

Không hard delete. Dùng mốc ẩn tin theo từng user trên `ChannelMember`.

---

## 1. Quy tắc nghiệp vụ

- Xóa là **theo từng người**: chỉ ẩn với user thực hiện, không ảnh hưởng người kia.
- Row chat (`Channel`) và `ChannelMember` **vẫn tồn tại** → chat vẫn nằm trong sidebar,
  mở lại vẫn nhắn tiếp được (kiểu WhatsApp, không phải Messenger).
- Ẩn mọi tin có `id <= clearedUpToMessageId`. Tin mới hơn hiện bình thường.
- Sau khi xóa: `lastReadMessageId` = mốc xóa → unread = 0; tin mới đếm như thường.
- Không đụng quan hệ `Friend`. Xóa chat ≠ hủy kết bạn.
- Chỉ áp dụng cho channel DM (type `DM`). Kênh workspace không dùng chung cơ chế này ở phase này.
- Đồng bộ đa tab của chính mình bằng socket `channel_cleared` tới room `user:{id}`.

## 2. Hiện trạng

- `Message` là một row dùng chung cho cả hai người - không có bản sao theo user.
- `ChannelReadState` (per user/channel) đã có `lastReadMessageId`, `lastReadAt`.
- `getMessagesForDM` chỉ lọc `deletedAt: null` → mọi member thấy cùng danh sách.
- `getAllFriendsChannels` (`friend.services.ts`) lấy `lastMessage` không lọc theo user.
- Chưa có API xóa cuộc trò chuyện, chưa có field mốc ẩn.

## 3. Thiết kế

### 3.1 Schema

```prisma
model ChannelMember {
  // ...
  /// "Xóa cuộc trò chuyện" theo từng user: ẩn mọi tin có id <= mốc này.
  clearedUpToMessageId BigInt?   @map("cleared_up_to_message_id")
  clearedAt            DateTime? @map("cleared_at")
}
```

Dùng `messageId` thay vì timestamp: id autoincrement đơn điệu, tránh trùng `createdAt`.

### 3.2 API

```
DELETE /channels/:channelId/messages
→ { clearedUpToMessageId: string, clearedAt: string }
```

Điều kiện: user là member ACTIVE của channel DM.

Transaction:
1. `max(id)` của tin trong channel.
2. `ChannelMember.clearedUpToMessageId = maxId`, `clearedAt = now()`.
3. Upsert `ChannelReadState.lastReadMessageId = maxId`, `lastReadAt = now()`.
4. Reset unread Redis + emit `channel_cleared { channelId, clearedUpToMessageId }` tới `user:{userId}`.

Idempotent: xóa lần nữa khi không có tin mới → mốc không đổi, vẫn trả 200.

### 3.3 Các điểm đọc phải lọc theo mốc

| Nơi đọc | File | Xử lý |
|---|---|---|
| Danh sách tin + total | `getMessagesForDM` | `id > clearedUpToMessageId` |
| Preview lastMessage | `getAllFriendsChannels` | lọc theo member hiện tại |
| Tin đã ghim | `getPinnedMessages` | lọc theo user đang xem |
| Reply preview | `getMessagesForDM` | `replyTo: null` nếu tin gốc <= mốc |
| Socket reaction/pin/edit | `useChannelSocket` handlers | client bỏ qua tin id <= mốc |
| Unread | Redis aggregator | đã reset; tin mới bình thường |

### 3.4 Luồng ví dụ

- Lịch sử 1..100. A xóa → A rỗng, B thấy 1..100.
- B gửi 101 → A thấy 101 (đầu tiên), B thấy 1..101.
- A gửi 102 → A có 101,102; B có 1..102. Hai bên nhìn khác nhau nhưng cùng một hội thoại.

## 4. Phân phase

| Phase | File | Nội dung | Phụ thuộc |
|---|---|---|---|
| 1 | [01-server.md](./01-server.md) | Migration, API clear, lọc message list + lastMessage, read state, socket emit | - |
| 2 | [02-client.md](./02-client.md) | Menu "Xóa cuộc trò chuyện", gọi API, reset list, empty state | 1 |
| 3 | [03-socket.md](./03-socket.md) | Payload `channel_cleared`, handler đa tab, bỏ qua tin đã ẩn | 2 |
| 4 | [04-hardening.md](./04-hardening.md) | Reply preview, pinned, attachments, search, race, tài liệu | 3 |

## 5. Ngoài phạm vi

- Xóa vĩnh viễn (hard delete) khi cả hai cùng xóa - có thể là job dọn sau.
- Ẩn row chat khỏi sidebar (kiểu Messenger) - đã chốt kiểu WhatsApp.
- Xóa file/media vật lý trên storage.
- API chặn / bỏ chặn bạn bè (làm ở feature riêng).
- "Tin nhắn chờ" (message request) - feature riêng, xem mục 6.
- Search tin nhắn trong channel/DM: hiện `search.services.ts` chỉ search user + channel (chưa có
  search message) → chưa có đường rò rỉ nào để lọc. Khi thêm search message phải áp mốc xóa.
- Notification cũ trỏ tới tin đã ẩn: click vào sẽ không jump được (tin không còn trong list) →
  `DirectChat` dừng phân trang khi hết trang, không báo lỗi. Có thể thêm toast "Tin nhắn không còn"
  khi làm lại UI notification.

### Race đã chấp nhận

- A xóa đúng lúc B gửi: tin commit **trước** `max(id)` bị ẩn (coi như A muốn xóa tới lúc bấm),
  tin commit **sau** thì hiện. Không khóa channel nên đây là hành vi chấp nhận được.
- A xóa ở 2 tab cùng lúc: cả hai cùng set mốc bằng `max(id)` → idempotent, mốc lớn hơn thắng.
- Tin mới tới qua socket đúng lúc mutation chạy: client **không** xóa trắng list mà lọc
  `id <= clearedUpToMessageId` (xem `useScrollMessage`) → không mất tin vừa tới.

## 6. Thứ tự với "tin nhắn chờ"

**Không bắt buộc phải làm xóa đoạn chat trước**, nhưng nên làm theo thứ tự này:

1. Xóa cuộc trò chuyện (feature này) - độc lập, cùng đụng `ChannelMember`/DM.
2. API chặn / bỏ chặn (`FriendStatus.BLOCKED`) - vì "tin nhắn chờ" cần biết block xử lý thế nào.
3. Tin nhắn chờ (message request) - thêm trạng thái DM cho người nhận.

Lý do: xóa chat là thao tác trên DM đã tồn tại; "tin nhắn chờ" thêm một trạng thái mới cho DM
(người nhận chưa chấp nhận). Làm xóa trước giúp chốt hành vi DM cơ bản (đọc/ẩn/unread) trước khi
chồng thêm trạng thái, giảm số nhánh phải test cùng lúc. Nếu ưu tiên chặn spam thì có thể đảo
(block → chờ → xóa).
