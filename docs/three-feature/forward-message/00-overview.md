# Chuyển tiếp tin nhắn (forward-message)

> Bản đầy đủ chi tiết nằm ở [docs/foward-message/](../../foward-message/00-overview.md).
> Thư mục này là bản tóm tắt trong chuỗi 3 feature + phần bổ sung khi chạy sau Block và Tin nhắn chờ.

---

## 1. Tóm tắt

- Bấm "Chuyển tiếp" trên tin → modal chọn đích: **bạn bè đã kết bạn** + **channel đã join mọi workspace**.
- Chọn đích → **gửi ngay** tin chuyển tiếp (hướng B) và **điều hướng** tới kênh đích (`/friends?channel=...` hoặc `/workspaces/<id>?channel=...`).
- Server: `GET /channels/forward-targets`; (tuỳ chọn) lưu `forwardedFromId` để hiện nhãn "Đã chuyển tiếp".

## 2. Phân phase

| Phase | File | Nội dung |
|---|---|---|
| 1 | [01-server.md](./01-server.md) | Endpoint targets + (tuỳ chọn) forwardedFrom |
| 2 | [02-client-modal.md](./02-client-modal.md) | `ForwardMessageModal` + wiring `handleForward` |
| 3 | [03-send-navigate.md](./03-send-navigate.md) | Gửi ngay + điều hướng + notification |
| 4 | [04-integrate-block-pending.md](./04-integrate-block-pending.md) | Bổ sung: lọc đích bị chặn, xử lý DM pending |

## 3. Lý do đặt sau Block & Tin nhắn chờ

- Danh sách đích phải **lọc người bị chặn** (2 chiều) - cần `getUserRelation` + guard.
- Gửi vào DM có thể rơi vào **request PENDING** - dùng chung `send_message` guard, không tự viết lại.
- Nếu làm forward trước, phải quay lại sửa 2 chỗ này. Chi phí nhỏ nhưng có thật.

## 4. Định nghĩa hoàn thành (tóm tắt)

- [ ] Modal chọn đích đủ bạn bè + channel, search được, không có người bị chặn.
- [ ] Chọn đích → tin gửi ngay, điều hướng đúng kênh, notification.
- [ ] Không double-send, mất socket báo lỗi.
- [ ] DM pending xử lý đúng (chốt hành vi ở phase 4).
