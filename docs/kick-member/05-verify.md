# Phase 5 - Verify

---

## 1. Static checks

- [x] Server: `npx tsc --noEmit`, `eslint` (channel.services.ts, channel.controller.ts, channel.routes.ts, channel.events.ts, enum.ts)
- [x] Client: `npx tsc --noEmit`, `eslint` (channel.api.ts, channel.type.ts, events.ts, useSocketChannel.ts, MemberItemChannel.tsx)
- [x] Prisma client regenerated sau khi thêm enum; enum `channel_member_kicked` đã có trong DB

## 2. Test thủ công end-to-end

Chuẩn bị 3 user: A = OWNER, B = ADMIN, C = MEMBER. Dùng 2 trình duyệt / 2 tab.

| # | Hành động | Kỳ vọng |
|---|---|---|
| 1 | A kick C | C mất channel ở sidebar, nhận toast + notification, không mở được channel |
| 2 | B kick C | Như trên (ADMIN kick MEMBER) |
| 3 | B kick A (OWNER) | Không thấy nút / API 400 |
| 4 | B kick B | Không thấy nút / API 400 |
| 5 | C kick ai đó | Không thấy nút / API 403 |
| 6 | A kick B (ADMIN) | Thành công, B bị gỡ quyền admin |
| 7 | Mời lại C sau khi bị kick | C nhận được lời mời, vào lại được, tin nhắn cũ vẫn còn |
| 8 | Kick trong DM | API 400, UI không hiện menu |
| 9 | Người bị kick đang mở channel | Bị đưa ra khỏi channel ngay, store reset |
| 10 | Available member list ở tab khác | Danh sách thành viên cập nhật |

## 3. Regression

- [ ] Gán/gỡ ADMIN vẫn chỉ OWNER làm được
- [ ] `revokeInvite` cho pending invite vẫn chạy
- [ ] Mời bạn bè / duyệt join request không bị ảnh hưởng
- [ ] Unread count của người bị kick không còn channel đó

## 4. Checklist kết thúc

- [ ] Docs cập nhật nếu có thay đổi so với plan
- [ ] Không còn `console.log` trong menu kick
