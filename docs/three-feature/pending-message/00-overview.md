# Tin nhắn chờ (pending-message)

> Mục tiêu: người lạ nhắn A → tin không vào thẳng hộp thư chính mà vào **Tin nhắn chờ**.
> A xem ở 2 chỗ: tab trong trang Friends (Channel → Member → Tin nhắn) và nút trong profile user.
> A đồng ý → thành DM bình thường (tuỳ chọn: auto kết bạn); từ chối → ẩn; chặn → không tạo được request.

Phụ thuộc: **nên làm sau Block** (đã có `getUserRelation`). Nếu chưa có block, tạm check `FriendStatus` + danh sách chặn rỗng.

---

## 1. Quy tắc nghiệp vụ cần chốt

- **Ai bị coi là "người lạ"?** Chưa là bạn (`FriendStatus` không `ACCEPTED`) và không cùng workspace? Chốt: chưa ACCEPTED.
- **Chờ ở đâu?** Tin nằm trong DM channel có trạng thái `PENDING` (xem phase 1) - không tạo channel riêng khác loại.
- **Người gửi thấy gì?** Thấy tin đã gửi (giống request sent), nhưng không thấy trạng thái "đã đọc"/"chờ duyệt" chi tiết.
- **Chấp nhận:** chuyển DM sang ACTIVE, hiện ở sidebar chính, unread tính bình thường. Có auto kết bạn không? Messenger: chấp nhận = có thể nhắn tiếp, kết bạn riêng. Khuyến nghị v1: **chấp nhận chỉ mở DM**, không auto-friend (ít hệ quả hơn).
- **Từ chối:** ẩn phía A; phía B vẫn thấy đã gửi (không báo bị từ chối rõ) hoặc báo nhẹ.
- **Chặn:** nếu A đã chặn B → B không tạo được request (server guard từ feature block).
- **Spam limit:** tối đa N request chờ chưa đọc từ 1 người / hoặc tổng; ngoài ra B không gửi tiếp được cho tới khi A xử lý. Nên có, nêu ở phase 1.
- **Tin đầu tiên:** v1 chỉ "tin đầu tiên của người lạ tạo request", các tin sau vào cùng request tới khi A xử lý.
- **Thông báo:** badge số request chờ; không push notification nếu chưa có hệ thống notification.

## 2. Phân phase

| Phase | File | Nội dung |
|---|---|---|
| 1 | [01-server.md](./01-server.md) | Schema trạng thái DM/request, `getOrCreateDM`, API list/accept/decline |
| 2 | [02-socket-unread.md](./02-socket-unread.md) | Socket request mới, unread tách khỏi sidebar, badge |
| 3 | [03-client-ui-tab.md](./03-client-ui-tab.md) | Tab "Tin nhắn chờ" trong Friends: Channel → Member → Tin nhắn |
| 4 | [04-client-profile-entry.md](./04-client-profile-entry.md) | Nút "Tin nhắn chờ" trong profile user |
| 5 | [05-verify.md](./05-verify.md) | Test, edge case, hồi quy với block và forward |

## 3. Định nghĩa hoàn thành (tóm tắt)

- [ ] Người lạ nhắn → vào Tin nhắn chờ, không làm nảy badge chat chính.
- [ ] Xem được danh sách chờ ở cả tab Friends và profile.
- [ ] Chấp nhận → DM bình thường ở sidebar; từ chối → ẩn; chặn → không tạo được.
- [ ] Không lộ nội dung request cho người khác; chỉ người nhận xử lý được.
- [ ] Block hoạt động cùng (đã chặn thì không tạo request).
