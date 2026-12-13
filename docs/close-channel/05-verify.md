# Phase 5 - Verify đóng kênh

## 1. Static checks

- [x] Server: `npx tsc --noEmit`, eslint (channel.services.ts, channel.controller.ts, channel.routes.ts, channel.events.ts, middlewares, workspace/search/redis/invite/friend services)
- [x] Client: `npx tsc --noEmit -p tsconfig.app.json`, eslint (channel.api.ts, events.ts, useSocketChannel.ts, ChannelSettingsModal.tsx)
- [x] Prisma client regenerated; cột `channels.deleted_at`, `channels.deleted_by_id` đã có trong DB

## 2. Test thủ công end-to-end

Chuẩn bị: A = channel OWNER, B = ADMIN, C = MEMBER. Workspace có >= 2 kênh.

| # | Hành động | Kỳ vọng |
|---|---|---|
| 1 | A mở Cài đặt kênh → Nâng cao → Xóa kênh | Modal hiện, nút Xóa disabled tới khi nhập đúng tên kênh |
| 2 | A nhập sai tên | Nút Xóa vẫn disabled |
| 3 | A nhập đúng tên → Xóa | Kênh biến mất với A, B, C; toast thành công |
| 4 | B / C đang mở kênh đó khi A xóa | Bị đẩy ra, store reset, workspace chọn kênh còn lại |
| 5 | B hoặc C mở Cài đặt kênh | Không thấy nút Xóa kênh, chỉ thấy "Rời khỏi kênh" |
| 6 | A xóa kênh cuối cùng của workspace | API 400 `Không thể đóng kênh cuối cùng của workspace`, UI báo lỗi |
| 7 | Search kênh đã xóa | Không xuất hiện |
| 8 | Invite link của kênh đã xóa | Báo link không hợp lệ |
| 9 | Unread badge của kênh đã xóa | Không còn |

## 3. Regression

- [ ] Kick / rời kênh vẫn chạy
- [ ] Tạo kênh mới, invite, join request vẫn chạy
- [ ] Workspace detail không lỗi khi có kênh đã xóa
- [ ] DM list / friend list không bị ảnh hưởng

## 4. Giới hạn đã biết

- Chưa có UI khôi phục kênh (soft delete chỉ để bảo toàn data).
- File attachment vật lý vẫn còn trên storage.
