# Phase 4 - Kiểm thử & edge case

> Chạy sau phase 1-3. Mục tiêu: chốt hành vi forward (gửi ngay) trên DM và Channel, không hồi quy reply/xóa/gửi tin.

---

## 1. Chuẩn bị

- Seed user A (`tranquocviet10@example.com`) có: ≥ 2 bạn bè, ≥ 2 workspace, mỗi workspace ≥ 2 channel (1 public, 1 private), có DM cũ và 1 bạn chưa từng nhắn.
- Seed user B (`admin@gmail.com`) để kiểm tra phía nhận.

## 2. Checklist thủ công

### Modal

- [ ] Bấm Chuyển tiếp trên tin text → modal mở, preview đúng nội dung + người gửi.
- [ ] Bấm Chuyển tiếp trên tin emoji/gif → preview đúng loại, gửi đi giữ đúng `messageType`.
- [ ] Không có nút Chuyển tiếp trên tin đã thu hồi / tin hệ thống (CONFIG).
- [ ] Bạn bè chưa từng nhắn vẫn hiện (có xử lý DM mới - gửi được).
- [ ] Chỉ thấy workspace/channel đã join - không thấy channel của workspace đã rời, channel đã đóng.
- [ ] Search "abc" → lọc cả bạn bè và channel/workspace, không gọi API mỗi keystroke.
- [ ] Search không khớp → Empty, không lỗi.

### Gửi + điều hướng

- [ ] Chọn DM → tin gửi ngay, điều hướng `/friends`, đúng đoạn chat, tin hiện ở cuối.
- [ ] Chọn channel ở workspace khác workspace đang mở → chuyển đúng workspace + channel, tin hiện.
- [ ] Chọn channel private mà user là member → gửi được.
- [ ] URL có `?channel=...` → F5 vẫn chọn đúng channel.
- [ ] Chuyển tiếp vào chính kênh đang mở → gửi được tin mới (hoặc bị chặn nếu bật filter - chốt hành vi).
- [ ] Double click item → chỉ 1 tin được gửi.
- [ ] Notification "Đã chuyển tiếp tin nhắn" hiện 1 lần.

### Phía nhận

- [ ] Người nhận B thấy tin qua socket ngay, sidebar preview cập nhật.
- [ ] Sidebar kênh gốc không đổi vì forward.
- [ ] (Nếu có phase 1 mục 5) kênh đích hiện nhãn "Đã chuyển tiếp từ ...".

### Hồi quy

- [ ] Reply vẫn hoạt động, không lẫn với forward.
- [ ] Xóa đoạn chat DM vẫn đúng (mốc `clearedUpToMessageId`).
- [ ] Gửi tin thường ở DM và Channel bình thường.

## 3. Edge case

| Case | Kỳ vọng |
|---|---|
| Mất kết nối mạng khi gửi | Không điều hướng, báo lỗi, modal còn mở để thử lại |
| Tin gốc bị thu hồi giữa lúc mở modal và gửi | Forward vẫn gửi content đã cache (hoặc chặn + toast - chốt) |
| Bạn bè bị huỷ kết bạn sau khi modal mở | Server là nguồn chốt: nếu DM channel còn thì gửi được, không thì lỗi rõ ràng |
| Channel đích bị kick user giữa lúc mở | `send_message` server kiểm tra member → bỏ qua; client báo lỗi (timeout check) |
| Forward tin CONFIG (tin hệ thống) | Không cho chọn forward (ẩn nút) |
| Forward tin đã xóa phía mình (`id <= clearedUpToMessageId`) | Không có trong list → không forward được, đúng |
| User không có bạn bè & không có channel | Modal hiện Empty "Không có cuộc trò chuyện nào" |
| Gửi nhầm | User thu hồi tin ở kênh đích như tin thường |

## 4. Test tự động (tuỳ chọn)

- Server: supertest cho `GET /channels/forward-targets` với user không member workspace → không lọt channel.
- Client: unit test `forwardMessageTo` gọi đúng emit + navigate.

## 5. Định nghĩa hoàn thành

- [ ] Toàn bộ mục 2 pass.
- [ ] Các edge case ở mục 3 đã chốt hành vi (bảng ghi rõ kỳ vọng).
- [ ] Không có warning key React / console error trong lúc test.
- [ ] Dọn dữ liệu test tạo ra (tin test) sau khi xong.
