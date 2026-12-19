# Phase 5 - Verify

## 1. Static checks

- [ ] Server: `npx tsc --noEmit`, eslint (`channel.services.ts`, `channel.controller.ts`)
- [ ] Client: `npx tsc --noEmit -p tsconfig.app.json`, eslint (`channel.api.ts`, `InviteLinkSettings.tsx`, `ChannelSettingsModal.tsx`)

## 2. Test thủ công end-to-end

Chuẩn bị: A = OWNER/ADMIN channel, B = MEMBER, kênh `#general` public và `#private` riêng tư.

| # | Hành động | Kỳ vọng |
|---|---|---|
| 1 | A mở settings → Thành viên → Link mời | Hiện link hiện tại + form tạo mới |
| 2 | A copy link | Toast "Đã sao chép link mời", clipboard đúng URL |
| 3 | A chọn "Không hết hạn" → Tạo link mới | Link mới hiện ra, hint "Không hết hạn" |
| 4 | A chọn "Có hạn" → 1 giờ → Tạo | Hint "Hết hạn lúc dd/MM/yyyy HH:mm" |
| 5 | Tạo link lần 2 khi đã có link | Có Popconfirm cảnh báo; sau khi tạo, link cũ không còn dùng được (mở thử URL cũ báo lỗi) |
| 6 | A bấm Thu hồi | Popconfirm → sau xác nhận, khối link biến mất, còn form tạo mới |
| 7 | B (MEMBER) mở kênh public → Link mời | Thấy và tạo/thu hồi được |
| 8 | B mở kênh private → Link mời | Thấy Empty "không có quyền", không có request API link nào trong Network |
| 9 | Kênh chưa từng có link | Hiện "Kênh chưa có link mời nào.", không hiện lỗi đỏ |
| 10 | Link có hạn đã quá hạn | Hiện "Link đã hết hạn", ẩn input, vẫn tạo được link mới |
| 11 | User khác dùng link vừa tạo | Join được kênh qua trang `/invite/:code` |

## 3. Regression

- [ ] Text "Cài đặt" trong `ChannelMemberModal` vẫn mở đúng tab
- [ ] Các tab settings khác (Thông tin kênh, Thành viên, Thông báo, Nâng cao) không bị ảnh hưởng
- [ ] Invite link ở `ChannelMemberModal` (copy) vẫn chạy
- [ ] Đóng kênh / rời kênh vẫn chạy

## 4. Giới hạn đã biết

- Không countdown thời gian thực (quyết định đã chốt) - chỉ hiển thị mốc hết hạn.
- Mỗi channel chỉ 1 link ACTIVE tại một thời điểm.
- **Thu hồi link KHÔNG chặn tức thời người đã mở link trước đó.** Socket `channel_link_updated`
  chỉ emit tới member ACTIVE của kênh, nên người ngoài đang treo trang `/invite/:code` không
  nhận được event và vẫn thấy thông tin kênh + nút "Tham gia" cho tới khi bấm.
  Lớp chặn thật nằm ở server: `GET /channel-invites/:code` trả 404 khi link đã thu hồi/hết hạn
  hoặc kênh đã private, và `POST /channels/:id/request-join` trả 403 với kênh private.
  Đây là hành vi đã chốt: revoke chỉ chặn người mở link SAU thời điểm thu hồi.
- **Kênh public luôn có link:** tạo kênh mới và chuyển private → public đều tự tạo link
  `expiresAt: null` nếu chưa có link ACTIVE. Public → private thu hồi toàn bộ link ACTIVE
  (cùng transaction với update channel, ghi `revokedById`).

