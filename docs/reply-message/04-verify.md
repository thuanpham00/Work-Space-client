# Phase 4 - Verify

> Chạy sau khi xong phase 1-3. Gồm lint/typecheck và checklist test tay.

---

## 1. Typecheck / lint

```bash
# client
cd client && npx tsc -b && npx eslint .

# server
cd server && npx tsc --noEmit && npx eslint .
```

## 2. Checklist test tay

### 2.1 Gửi reply

- [ ] Bấm Trả lời ở tin A → composer hiện thanh reply (tên + nội dung A).
- [ ] Gõ nội dung, gửi → tin B hiện trong chat có preview A phía trên.
- [ ] Sau khi gửi, thanh reply biến mất, input reset.
- [ ] Reload trang → B vẫn có preview A (REST include).
- [ ] Tab thứ 2 (cùng user) đang mở kênh → nhận B realtime có preview A.

### 2.2 Huỷ reply

- [ ] Bấm X trên thanh reply → thanh biến mất, nội dung đang gõ vẫn còn.
- [ ] Esc → huỷ reply.
- [ ] Đang reply A, chuyển sang kênh khác → thanh reply biến mất.
- [ ] Đang edit tin, bấm Trả lời → edit bị huỷ, thanh reply hiện.
- [ ] Đang reply, bấm Chỉnh sửa → reply bị huỷ.

### 2.3 Tin gốc bị thu hồi

- [ ] B trả lời A. A bị thu hồi → A biến khỏi chat, B vẫn còn và preview hiện "Tin nhắn gốc đã bị xóa".
- [ ] Reload → B vẫn hiện "Tin nhắn gốc đã bị xóa".
- [ ] Đang soạn reply cho A, A bị thu hồi từ tab khác → thanh reply biến mất.
- [ ] A bị thu hồi rồi, thử reply vào A (nếu tin A còn thấy ở chỗ khác như pinned) → không mở được reply.

### 2.4 Validate ở server

- [ ] Gửi `reply_to_id` là tin đã thu hồi (giả lập bằng devtools/socket) → tin mới gửi bình thường, không có preview.
- [ ] Gửi `reply_to_id` khác kênh → tin mới gửi bình thường, không có preview.
- [ ] Gửi `reply_to_id` không tồn tại → tin mới gửi bình thường, không lỗi 500.
- [ ] Reply tin CONFIG → không có preview.

### 2.5 Không hồi quy

- [ ] Gửi tin thường vẫn hoạt động, `replyTo = null`.
- [ ] DM và channel đều hoạt động (ChannelChat + DirectChat).
- [ ] Optimistic edit / recall / reaction / pin không bị ảnh hưởng.
- [ ] Ghost pin/unread counter không lệch sau khi có tin reply.

## 3. Definition of done

- [ ] Tất cả checklist trên pass. (test tay - chưa chạy)
- [x] tsc + eslint pass 2 repo.
- [x] Không có TODO về reply còn lại trong code (`rg "TODO.*reply" client/src`).
