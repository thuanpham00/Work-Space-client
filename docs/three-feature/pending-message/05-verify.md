# Tin nhắn chờ - Phase 5: Kiểm thử & edge case

> Repo: client + server. Kết quả: chốt hành vi request với block, forward, xoá cuộc trò chuyện.

---

## 1. Chuẩn bị

- User A (người nhận), User B (người lạ gửi), User C (bạn bè của A).
- DM giữa A-B chưa tồn tại.

## 2. Checklist

### Tạo request
- [ ] B nhắn A lần đầu → A thấy request chờ, badge tăng; sidebar chat chính của A không có DM này.
- [ ] B nhắn tiếp → tin vào cùng request, không tạo request mới.
- [ ] B nhắn A khi A đã chặn B → server chặn, không tạo request.
- [ ] Spam giới hạn: sau N tin/request, B không gửi thêm được (nếu bật).

### Xử lý
- [ ] A accept → DM hiện sidebar, badge giảm, tin cũ còn; B thấy trạng thái bình thường.
- [ ] A decline → request mất khỏi tab A; B thấy gì (chốt: vẫn thấy đã gửi, không báo bị từ chối rõ).
- [ ] Accept ở tab 2 → tab 1 cập nhật qua socket.
- [ ] A xoá cuộc trò chuyện sau accept → mốc clear vẫn đúng (không hồi quy).

### Profile
- [ ] Profile B từ góc nhìn A khi có request → nút "Tin nhắn chờ (n)".
- [ ] Sau accept → nút đổi thành "Nhắn tin".
- [ ] Profile người bị chặn → không còn nút.

### Forward
- [ ] A forward một tin tới B đang ở request PENDING: chốt hành vi - gửi vào request hay chặn? (Khuyến nghị: gửi vào DM và nếu B phía nhận thì request của A bị đánh dấu PENDING tương ứng - dùng cùng logic `send_message`).
- [ ] Không lộ tin chuyển tiếp cho người khác.

### Unread & badge
- [ ] Tin trong request không làm badge chat chính tăng.
- [ ] Accept chuyển số unread request sang chat chính (hoặc reset - chốt).
- [ ] F5 giữ đúng badge.

## 3. Edge case

| Case | Kỳ vọng |
|---|---|
| Cả 2 bên gửi trước khi ai accept | Mỗi bên có request của bên kia; accept 1 bên thì cả cặp mở |
| A chặn B khi đang có request | Request ẩn/xoá với A; B không gửi thêm được |
| A bỏ chặn B | Request cũ có hồi sinh hay không? (Khuyến nghị: không, B gửi lại tạo request mới) |
| B xoá tài khoản | Request mất theo cascade |
| B thu hồi hết tin | Request vẫn còn (đánh dấu trống) hay tự decline? (Chốt: vẫn còn, hiện "Tin nhắn đã thu hồi") |
| Tin CONFIG (hệ thống) tạo channel | Không thành request |
| B block A sau khi gửi | A không xử lý được? (Chốt: A vẫn decline được bình thường) |

## 4. Định nghĩa hoàn thành

- [ ] Toàn bộ checklist pass.
- [ ] Các edge case được ghi kết quả chốt.
- [ ] Không hồi quy clear conversation / reply / reaction / forward.
- [ ] Dọn data test.
