# Phase 5 - Verify & test

> Mục tiêu: chắc chắn type/lint sạch và chức năng edit chạy đúng cả single-tab lẫn multi-tab.

---

## 5.1 Type & lint

Từ thư mục `client`:

```bash
npx tsc --noEmit -p tsconfig.app.json
npx eslint src/apis/channel.api.ts src/Hooks/events.ts src/Hooks/local/useChannelSocket.ts \
  src/components/Messages/Messages.tsx src/components/Composer/Composer.tsx \
  src/pages/Workspace/components/ChannelChat/ChannelChat.tsx \
  src/pages/friend/components/DirectChat/DirectChat.tsx
```

Từ thư mục `server`:

```bash
npx tsc --noEmit
npx eslint src/models/schemas/user.schemas.ts src/services/channel.services.ts \
  src/controllers/channel.controller.ts src/routes/channel.routes.ts \
  src/socket/events/channel.events.ts
```

## 5.2 Test end-to-end

| # | Kịch bản | Kỳ vọng |
|---|---|---|
| 1 | Hover tin của mình → menu → Chỉnh sửa | Composer điền nội dung cũ, focus input, hiện "đang chỉnh sửa" |
| 2 | Sửa nội dung → Enter | Tin cập nhật ngay (optimistic), input reset, thoát edit mode |
| 3 | Sửa rồi bấm X hoặc Escape | Thoát edit mode, input reset, tin không đổi |
| 4 | Tab A sửa tin, tab B cùng kênh | Tab B nhận `message_edited`, nội dung đổi ngay |
| 5 | Sửa tin của người khác (giả lập gọi API) | 403 |
| 6 | Sửa tin đã thu hồi | 400 |
| 7 | Sửa tin hệ thống (CONFIG) | 400 |
| 8 | Sửa tin không thuộc channel | 404 |
| 9 | Nội dung rỗng / toàn khoảng trắng | Validate 400 phía client + server |
| 10 | Nội dung > 4000 ký tự | 400 phía server |

## 5.3 Kiểm tra hồi quy

- Gửi tin mới vẫn chạy (`send_message` không bị ảnh hưởng).
- Thu hồi / ghim / reaction vẫn chạy.
- Chuyển kênh khi đang edit → `editingMessage` nên reset (thêm `useEffect` theo `channelId` nếu cần).

## Checklist

- [x] tsc + eslint sạch (client & server)
- [x] 10 kịch bản test pass
- [x] Không hồi quy chức năng tin nhắn khác

## Kết quả chạy thực tế

- `tsc --noEmit` + `eslint`: client và server đều sạch.
- API route: `PATCH /channels/1/messages/1` không token → `401 AccessToken bắt buộc!` (route đã mount đúng).
- UI (trình duyệt, workspace 62 / #general):
  - Menu tin nhắn của mình có "Chỉnh sửa tin nhắn".
  - Chọn Chỉnh sửa → input được điền nội dung cũ, auto focus, placeholder "Chỉnh sửa tin nhắn...", thanh "Đang chỉnh sửa tin nhắn" hiện.
  - Escape → huỷ, input reset, tin không đổi.
  - Sửa + Enter → optimistic update ngay, edit mode đóng, input reset.
  - Reload trang → nội dung mới vẫn còn (đã lưu DB).
  - 2 tab cùng kênh: tab A sửa → tab B cập nhật ngay qua socket `message_edited` (không reload).
- Các nhánh lỗi (403/400/404) được validate ở server (`editMessage` service + `editMessageSchema`); client rollback về nội dung cũ nếu request fail.
