# Phase 4 - Hardening: các đường rò rỉ + race + tài liệu

> Mốc ẩn chỉ chặn được danh sách tin chính. Phase này chặn các đường đọc khác và chốt hành vi biên.

---

## 1. Các đường rò rỉ phải chặn

| Đường | File | Xử lý |
|---|---|---|
| Reply preview tới tin đã ẩn | `getMessagesForDM` | Nếu `replyTo.id <= clearedId` → trả `replyTo: null` (hoặc `{ unavailable: true }`) |
| Tin đã ghim | `getPinnedMessages` | Lọc `message.id > clearedId` của user đang xem |
| Attachment/media panel | `getAttachmentsForChannel` | Lọc theo mốc của user |
| Search tin nhắn | `search.services.ts` | Lọc theo mốc user (nếu search trong channel/DM) |
| Notification cũ trỏ tới tin đã ẩn | UI notification | Khi click, nếu tin không còn → báo "Tin nhắn không còn" |
| Jump-to-message | `DirectChat.handleJumpToMessage` | Tin đã ẩn không có trong list → pagination tới hết vẫn không thấy thì dừng (đã có logic dừng) |

## 2. Race

- A xóa đúng lúc B gửi:
  - Tin commit trước `max(id)` → bị ẩn (coi như A muốn xóa hết tới lúc bấm).
  - Tin commit sau → hiện.
  - Chấp nhận được; ghi vào tài liệu.
- A xóa cùng lúc 2 tab → cả hai cùng set mốc, idempotent (mốc lớn hơn thắng nếu dùng `max`).
- Tin mới đến qua socket trong lúc mutation đang chạy: `onSuccess` set rỗng có thể xóa mất tin vừa tới. Xử lý: thay vì `setMessages([])`, lọc bỏ tin `id <= clearedUpToMessageId` từ response.

## 3. Hành vi biên

- Channel rỗng → xóa vẫn 200, mốc = null (không ẩn gì).
- Xóa khi đang load thêm trang cũ → huỷ phân trang, reset `pagination`.
- Xóa khi đang reply/edit → reset `replyTarget`/`editingMessage`.
- Không cho xóa kênh workspace qua route này (chỉ DM) - hoặc mở rộng có chủ đích.

## 4. Test tay

| # | Hành động | Kỳ vọng |
|---|---|---|
| 1 | A xóa DM với B | A trống, sidebar A còn row, B đủ lịch sử |
| 2 | B gửi tin mới | A thấy 1 tin, B thấy tin nối tiếp |
| 3 | A gửi tin mới | Cả hai thấy, lịch sử B vẫn đủ |
| 4 | A xóa lần 2 khi không có tin mới | Không lỗi, mốc không đổi |
| 5 | A xóa khi mở 2 tab | Cả hai tab trống |
| 6 | A xóa xong mở lại từ sidebar | Vẫn mở được, chat trống, nhắn tiếp được |
| 7 | A xóa khi có tin đã ghim / reply | Không lộ nội dung cũ qua pinned/reply preview |
| 8 | Unread trước khi xóa | Sau xóa badge về 0 |

## 5. Tài liệu

- Cập nhật `docs/delete-message-channel-DM/00-overview.md` nếu hành vi thay đổi.
- Ghi chú vào `note.md` nếu còn TODO (ẩn row kiểu Messenger, job hard delete).

## 6. Định nghĩa hoàn thành

- [ ] Không còn đường đọc nào lộ tin <= mốc.
- [ ] Test tay case 1-8 pass (hoặc ghi lại case fail + log).
- [ ] tsc + eslint server/client pass.
