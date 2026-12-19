# Phase 5 - Verify đóng workspace

## 1. Static checks

- [ ] Server: `npx tsc --noEmit`, eslint (`workspace.services.ts`, `workspace.controller.ts`, `workspace.routes.ts`, `workspace.events.ts`, `workspace.middlewares.ts`, `channel.middlewares.ts`, `categoryChannel.services.ts`, `channel.events.ts`)
- [ ] Client: `npx tsc --noEmit -p tsconfig.app.json`, eslint (`workspace.api.ts`, `workspace.type.ts`, `events.ts`, `useSocketChannel.ts`, `WorkspaceSettingsModal.tsx`)
- [ ] Prisma client regenerated; cột `workspaces.deleted_at`, `workspaces.deleted_by_id` đã có trong DB

## 2. Test thủ công end-to-end

Chuẩn bị: A = OWNER workspace, B = MEMBER. Workspace có >= 2 kênh, B đang là member ACTIVE.

| # | Hành động | Kỳ vọng |
|---|---|---|
| 1 | A mở Cài đặt workspace | Thấy mục "Đóng workspace" |
| 2 | A nhập sai tên → nút Đóng disabled; nhập đúng → enabled | OK |
| 3 | A bấm Đóng | Toast thành công, modal đóng, chuyển về danh sách workspace |
| 4 | A mở lại `GET /workspaces` | Không còn workspace đã đóng |
| 5 | B đang mở workspace đó khi A đóng | Nhận `workspace_closed`, store reset, hiện màn 404 (`WorkspaceNotFound`) |
| 6 | B gọi `GET /workspaces/:id` | 404 |
| 7 | B gọi API channel của kênh trong workspace đó (`GET /channels/:id/messages`) | 404 |
| 8 | B gọi `DELETE /workspaces/:id` | 403 (hoặc 404 nếu middleware chặn trước) |
| 9 | A gọi `DELETE /workspaces/:id` lần 2 | 404 `Workspace không tồn tại` |
| 10 | Search tin nhắn / kênh trong workspace đã đóng | Không trả kết quả |
| 11 | Invite link / join request của workspace đã đóng | Báo không hợp lệ |
| 12 | Unread badge của các kênh đã đóng | Không còn |

## 3. Regression

- [ ] Tạo workspace mới, update workspace vẫn chạy
- [ ] Đóng kênh đơn lẻ (`closeChannel`) vẫn chạy
- [ ] Kick / rời kênh, invite, join request vẫn chạy
- [ ] Workspace detail không lỗi khi có kênh đã xóa
- [ ] DM list / friend list không bị ảnh hưởng
- [ ] Đăng nhập lại sau khi workspace bị đóng: sidebar không còn workspace đó

## 4. Giới hạn đã biết

- Chưa có UI khôi phục workspace (soft delete chỉ để bảo toàn data); khôi phục phải xử lý tay trong DB.
- File attachment vật lý trên R2 vẫn còn.
- Workspace đã đóng không tự dọn `WorkspaceMember` / `ChannelMember` row.
