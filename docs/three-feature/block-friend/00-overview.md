# Chặn bạn bè (block-friend)

> Mục tiêu: A chặn B → B không nhắn được A, A không thấy B trong các luồng "chọn người" (mời kênh,
> chuyển tiếp, search bạn bè), có thể bỏ chặn. Block là **quan hệ một chiều có lưu ai chặn ai**.

Hiện trạng: đã triển khai theo bảng `user_blocks` độc lập với bảng `friends`; luồng DM/block/unblock/socket và trang "Danh sách chặn" đã chạy được. Phần forward targets, profile public và vài guard phụ vẫn còn là gap (xem ghi chú ở từng phase).

---

## 1. Quy tắc nghiệp vụ cần chốt

- **Một chiều hay hai chiều?**
  - A chặn B → B không gửi tin được cho A. A có gửi được cho B không? (Messenger: A vẫn gửi được; WhatsApp: không.)
  - Khuyến nghị: **hai chiều không gửi được từ UI**, nhưng row lưu `blockerId = A`. A bỏ chặn → trở lại.
- Block có xoá tình bạn không? Messenger giữ friend, chỉ chặn tương tác. Khuyến nghị: **giữ row Friend**, `status = BLOCKED`.
- Block có ảnh hưởng DM channel cũ không? Không xoá channel, chỉ chặn gửi + ẩn khỏi danh sách chọn.
- B có biết bị chặn không? Không báo trực tiếp (tránh "block check"); chỉ là gửi thất bại/mất khỏi list.
- Block từ profile, từ chat header, từ menu bạn bè - cùng 1 API.
- Unblock: A tự bỏ, trạng thái về `ACCEPTED` nếu từng là bạn, hoặc `REJECTED`/null nếu không.

## 2. Phân phase

| Phase | File | Nội dung |
|---|---|---|
| 1 | [01-server.md](./01-server.md) | Schema/field ai chặn ai, API block/unblock/list, relation service |
| 2 | [02-server-guards.md](./02-server-guards.md) | Guard gửi tin DM, mời kênh, forward targets, request kết bạn |
| 3 | [03-client-ui.md](./03-client-ui.md) | Menu block ở profile/chat, confirm, sidebar state, empty state |
| 4 | [04-socket-verify.md](./04-socket-verify.md) | Socket `friend_blocked`, đồng bộ đa tab, test |

## 3. Định nghĩa hoàn thành (tóm tắt)

- [x] A chặn B → 2 chiều không gửi tin DM được (server chặn thật, không chỉ UI).
- [ ] B không còn trong danh sách mời kênh / forward của A và ngược lại. **Đã xong invite list; forward chưa implement (`Messages.tsx` còn TODO).**
- [x] A bỏ chặn → gửi lại được, lịch sử cũ còn nguyên.
- [x] Không lộ "đã bị chặn" qua message lỗi khác nhau (HTTP 403 trung tính; socket DM silent drop).
- [x] Socket đồng bộ trạng thái khi block ở tab khác.

## 4. Các gap đã biết (cần follow-up)

- Forward message: `client/src/components/Messages/Messages.tsx` `handleForward` vẫn là TODO, nên chưa có forward targets để lọc block.
- ProfileModal toàn cục: chưa có nút Block/Unblock; server API profile chưa trả relation/block state.
- Chưa có unit/integration test tự động; mới smoke test tay + `tsc`/`eslint`.
