# Forward - Phase 4: Tích hợp Block & Tin nhắn chờ + test

> Repo: client + server. Kết quả: forward hoạt động đúng trong hệ đã có block và request, có checklist test.

---

## 1. Ma trận đích khi chọn

| Quan hệ với đích | Hiện trong modal | Khi chọn |
|---|---|---|
| FRIEND, DM đã có | Có | Gửi bình thường |
| FRIEND, chưa có DM | Có | `POST /channels/dm` → gửi |
| STRANGER (chưa bạn) | **Không** trong "Bạn bè" (chỉ bạn bè). Channel chung thì vẫn forward được |
| REQUEST_PENDING (họ gửi mình / mình gửi họ) | Có (badge "Tin nhắn chờ") | Gửi vào DM → tôn trọng trạng thái request |
| BLOCKED_BY_ME / BLOCKED_ME | **Không** | Không cho chọn |

## 2. Test checklist

- [ ] Forward tới bạn bè bình thường → tin hiện cả 2 phía.
- [ ] Forward tới bạn bè chưa có DM → DM được tạo, tin hiện.
- [ ] Forward tới người đang chờ (request) → tin vào request, badge request tăng phía nhận.
- [ ] Forward tới người đã chặn mình → không có trong list; race thì không gửi được, client báo lỗi.
- [ ] Forward tới channel public/private đã join → tin hiện.
- [ ] Forward tới channel đã đóng (deletedAt) → không có trong list.
- [ ] Forward tin emoji/gif → giữ messageType.
- [ ] Forward tin đã thu hồi → không có nút.
- [ ] Double click item → 1 tin.
- [ ] Mở 2 tab, chọn đích tab 1 → tab 2 nhận tin qua socket.
- [ ] Sau forward, hồi quy: clear conversation DM, reply, reaction vẫn ổn.

## 3. Edge case

| Case | Kỳ vọng |
|---|---|
| Đích bị kick khỏi channel giữa lúc gửi | Server bỏ qua; client timeout 3s báo lỗi |
| Tin gốc bị thu hồi giữa modal và gửi | Chốt: vẫn gửi content cache hoặc chặn + toast |
| Forward vào chính kênh đang mở | Cho phép (hoặc filter - chốt) |
| Người nhận đã xoá đoạn chat (mốc clear) | Tin forward mới (id lớn) vẫn hiện với họ - đúng |
| Forward khi mất mạng | Không điều hướng, modal giữ nguyên |

## 4. Định nghĩa hoàn thành

- [ ] Checklist pass.
- [ ] Edge case chốt kết quả.
- [ ] Không hồi quy các feature trước.
- [ ] Dọn data test.
