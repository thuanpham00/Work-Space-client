# Chuyển tiếp tin nhắn (forward-message)

> Mục tiêu: bấm "Chuyển tiếp" trên một tin nhắn → mở modal chọn đích (bạn bè đã kết bạn + các channel đã join ở mọi workspace)
> → chọn đích → app **gửi ngay** tin chuyển tiếp vào đích đó và điều hướng tới kênh để user thấy kết quả.

Hiện trạng: nút Chuyển tiếp đã có trong `MessageActions.tsx` nhưng handler là TODO rỗng
(`handleForward` trong `Messages.tsx`). Feature này cần: modal chọn đích, gửi tin, điều hướng.

---

## 1. Quy tắc nghiệp vụ

- Đích chuyển tiếp gồm 2 loại:
  - **Bạn bè (DM)**: mọi bạn bè đã kết bạn → gửi vào DM channel tương ứng.
  - **Channel workspace**: mọi channel user đã join (public + private), gom theo workspace, gồm mọi workspace.
- Chỉ được chuyển tiếp tới nơi user là member ACTIVE → server vẫn là nơi kiểm tra cuối cùng.
- Nội dung chuyển tiếp = **tin mới** ở kênh đích, giữ `content`, `messageType`,
  và (tuỳ chọn) `forwardedFromMessageId` để UI hiển thị nhãn "Đã chuyển tiếp".
- Không chuyển tiếp: tin hệ thống (`CONFIG`), tin đã thu hồi (`deletedAt != null`).
- Người gửi ở kênh đích là user hiện tại.
- Chuyển tiếp nhiều đích cùng lúc: **ngoài phạm vi v1** (chọn 1 đích → gửi + điều hướng).
- Attachment: v1 chỉ text/emoji/gif; file/image chuyển tiếp là phase sau.
- **Vì gửi ngay không có bước xác nhận**, cần giảm rủi ro gửi nhầm (xem mục 3).

## 2. Hành vi đã chốt: gửi ngay (hướng B)

| Bước | Hành vi |
|---|---|
| Chọn đích | `socket.emit("send_message", { channel_id: đích, content, message_type, forwarded_from_message_id? })` |
| Phản hồi | Server emit `receive_message` cho room kênh + `receive_message_global` cho DM → tin hiện ở mọi tab |
| Điều hướng | Ngay sau khi emit: navigate tới kênh đích để user thấy tin vừa gửi |
| Xác nhận | `notification.success({ message: "Đã chuyển tiếp tin nhắn", ... })` |

Ưu: nhanh, ít bước, giống WhatsApp khi chọn 1 đích.
Nhược: gửi nhầm là gửi thật; kênh đích có thể hiện tin trước khi user kịp nhìn URL.
Giảm thiểu rủi ro ở v1:
- Sort đích hợp lý + search để chọn đúng.
- Không chọn nhầm do double click: disable item trong lúc gửi (`isSending`).
- Hiển thị rõ tên đích trên item (avatar + tên + workspace badge).
- Sau khi gửi, user có thể Thu hồi tin như tin thường nếu lỡ gửi (tính năng recall đã có).
- (Tương lai) toast kèm action "Hoàn tác" gọi recall trong vài giây - cần id tin mới từ socket ack.

## 3. Luồng tổng quát

1. User bấm Chuyển tiếp trên tin `M` (id, channelId gốc).
2. `ForwardMessageModal` mở: search + nhóm "Bạn bè" / từng workspace.
3. User chọn đích:
   - DM: `channelId` của DM channel với bạn đó.
   - Channel: `{ workspaceId, channelId, channelName }`.
4. Modal `isSending = true` → emit `send_message` → chờ `receive_message` (hoặc timeout ngắn) → navigate.
5. Trang đích mở đúng kênh (`channelStore` / query `channel`), tin chuyển tiếp đã nằm trong list qua socket.
6. (Nếu phase 1 có `forwardedFrom`) tin hiện nhãn "Đã chuyển tiếp từ ...".

## 4. Phân phase

| Phase | File | Nội dung | Phụ thuộc |
|---|---|---|---|
| 1 | [01-server.md](./01-server.md) | Endpoint danh sách đích, field `forwardedFrom` (tuỳ chọn) | - |
| 2 | [02-client-modal.md](./02-client-modal.md) | `ForwardMessageModal`, hook data, wiring từ `Messages.tsx` | 1 |
| 3 | [03-navigation-composer.md](./03-navigation-composer.md) | Gửi ngay + điều hướng + notification | 2 |
| 4 | [04-verify.md](./04-verify.md) | Test tay, edge case, checklist | 3 |

## 5. Ngoài phạm vi

- Chọn nhiều đích cùng lúc.
- Chuyển tiếp attachment/ảnh/file.
- Undo sau khi gửi (chỉ có thu hồi tin thường).
- Lịch sử "đã chuyển tiếp đi đâu" (không lưu bảng riêng ở v1).
