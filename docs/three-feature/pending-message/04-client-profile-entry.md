# Phase 4: Profile & nút "Nhắn tin"

- `ProfileModal.tsx` **luôn có nút "Nhắn tin"** cho mọi trạng thái chưa bị chặn:
  - Người lạ: `Nhắn tin` + `Kết bạn`
  - Đã gửi lời mời: `Nhắn tin` + `Hủy lời mời`
  - Đã kết bạn: `Nhắn tin`
  - Nhận lời mời: `Chấp nhận` + `Từ chối`
- `handleOpenMessage`: `POST /channels/dm` **chỉ tìm DM đã có tin** (trả `channelId | null`), không tạo channel. Nếu `null` → mở `DirectChat` ảo với `draftTargetUserId = userId`; **channel chỉ được tạo khi gửi tin đầu tiên** (`send_message` với `target_user_id`, ack trả `channelId` thật). Nếu đã có DM → mở thẳng `channelId`.
- **Chặn / Bỏ chặn** nằm trong nút `...` dọc (`MoreVertical`) mở `Dropdown`.
- Không còn nút "Xem tin nhắn chờ" trong profile.
- `tsc` + `eslint` pass.
