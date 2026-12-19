# Quản lý link mời của kênh (manage-invite-channel)

> Chốt hướng: **MEMBER được XEM link mời ở kênh public, nhưng chỉ ADMIN/OWNER được TẠO/THU HỒI link.**
> Kênh private: không ai dùng link (kênh private không hỗ trợ link mời).

---

## 1. Quy tắc nghiệp vụ

| Đối tượng | Xem link | Tạo link | Thu hồi link |
|---|---|---|---|
| OWNER / ADMIN - kênh public | Có | Có | Có |
| OWNER / ADMIN - kênh private | Không (kênh private không hỗ trợ link) | Không | Không |
| MEMBER - kênh public | **Có** | Không | Không |
| MEMBER - kênh private | Không | Không | Không |

- MEMBER vẫn mời được người khác qua đường hợp lệ: mời trực tiếp bạn bè (kênh public) → admin duyệt ở tab "Lời duyệt".
- MEMBER xem link để chia sẻ khi cần; việc vô hiệu hoá/rotate link là của ADMIN/OWNER để tránh member thu hồi link của người khác.
- Kênh private: giữ nguyên hành vi hiện tại (không có link, không gọi API).

## 2. Hiện trạng liên quan

- `GET/POST/PATCH /channels/:channelId/link`:
  - GET dùng `canManageMembersValidator` (MEMBER kênh public được xem).
  - POST/PATCH dùng `requireChannelAdmin` (chỉ ADMIN/OWNER).
- Mỗi kênh chỉ có 1 link ACTIVE; tạo mới tự thu hồi link cũ.
- DB `ChannelInvite` đã có `createdById`, `revokedById`, `revokedAt` nhưng API chưa trả ra.
- Client: `useChannelPermissions` là nguồn quyền duy nhất, có `canViewLink` (xem) và `canManageLink` (tạo/thu hồi).
- Socket `channel_link_updated` đã invalidate cache `["linkInviteChannel", channelId]`.

## 3. Phân phase

| Phase | File | Nội dung | Phụ thuộc |
|---|---|---|---|
| 1 | [01-server-enforce.md](./01-server-enforce.md) | Server: GET cho member public, POST/PATCH chỉ ADMIN/OWNER | - |
| 2 | [02-client-permissions.md](./02-client-permissions.md) | Client: `canViewLink` / `canManageLink`, ẩn form + nút thu hồi với member | 1 |
| 3 | [03-link-metadata.md](./03-link-metadata.md) | Trả `createdBy` / hiển thị người tạo link | 1 |
| 4 | [04-verify.md](./04-verify.md) | tsc/eslint + checklist test tay theo ma trận role × privacy | 1, 2, 3 |

## 4. Ngoài phạm vi

- Policy "ai được tạo link" cấu hình được (`ChannelInviteLinkPolicy`).
- Nhiều link ACTIVE cùng lúc.
- Mời thành viên trong `ChannelSettingsModal` (vẫn là placeholder).
- TTL theo quyền.

## 5. Bổ sung sau khi rà soát

- **Cooldown tạo link** (đã làm): 15 phút khi đang có link ACTIVE còn hạn, chặn ở
  **cả server** (`createInviteLink` throw 429) và client (`InviteLinkSettings` disable
  nút + đếm ngược). Link đã hết hạn thì tạo ngay được.
- **Link hết hạn**: `GET /channels/:id/link` trả 200 kèm `isExpired = true` (không còn 404)
  để UI phân biệt "chưa từng có link" với "link vừa hết hạn".
- **Dọn link hết hạn**: job `setInterval` 10 phút trong `index.ts` gọi
  `cleanupExpiredInviteLinks` → link ACTIVE quá hạn chuyển REVOKED (`revokedById = null`,
  hết hạn tự nhiên chứ không phải ai thu hồi).
- **Thu hồi không tức thời** với người ngoài đang mở link: socket chỉ tới member ACTIVE,
  nên họ chỉ bị chặn khi bấm "Tham gia" (server trả 403/404). Chi tiết ở
  `docs/link-invite-setting/05-verify.md`.

