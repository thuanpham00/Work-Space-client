# Đóng kênh (close channel) - Tổng quan & chia phase

> Mục tiêu: channel OWNER có thể đóng kênh. Đóng kênh = **soft delete** (`Channel.deletedAt`), giữ data để có thể khôi phục, ẩn kênh khỏi mọi API/UI.
> Phạm vi: **channel group (TEXT/VOICE)** trong workspace. DM không áp dụng.
> Không thêm policy cấu hình: **chỉ OWNER channel** được đóng kênh (ADMIN/MEMBER chỉ "rời kênh").

---

## 1. Quyết định đã chốt

| # | Câu hỏi | Quyết định |
|---|---|---|
| D1 | Xóa hẳn hay đánh cờ? | **Soft delete**: `Channel.deletedAt`, `Channel.deletedById`. Không cascade, không mất tin nhắn. |
| D2 | Ai được đóng kênh? | **Chỉ channel OWNER**. Không có policy cấu hình (đã cân nhắc `ChannelDeletionPolicy` và bác bỏ vì rủi ro ADMIN xóa kênh của OWNER). |
| D3 | Kênh cuối cùng của workspace? | **Chặn** (400): workspace luôn còn ít nhất 1 kênh active. Muốn dẹp workspace thì xóa workspace sau này. |
| D4 | Xác nhận UI? | Modal bắt **nhập đúng tên kênh** trước khi bấm xóa. |
| D5 | Data liên quan? | Giữ nguyên (member, message, attachment row, notification, invite...). Chỉ ẩn kênh khỏi query. |
| D6 | Redis? | `invalidateUnread(channelId)` + `removeActiveChannel(channelId)` + `invalidateChannelMembers` + `invalidateChannelPermissionContext` cho member. |
| D7 | Workspace member? | Sau khi ẩn kênh, `syncWorkspaceMember` cho từng member ACTIVE để người không còn kênh nào chuyển `LEFT`. |

---

## 2. Thay đổi schema

```prisma
model Channel {
  // ...
  deletedAt   DateTime? @map("deleted_at")
  deletedById BigInt?   @map("deleted_by_id")

  @@index([workspaceId, deletedAt])
}
```

Migration tay: `20261213_add_channel_soft_delete` với `ALTER TABLE channels ADD COLUMN deleted_at TIMESTAMP, ADD COLUMN deleted_by_id BIGINT;` + index.

---

## 3. Điểm lọc bắt buộc (`deletedAt: null`)

Các chỗ đọc channel trực tiếp hoặc lồng trong include:

### Middleware (chặn sớm nhất)

- `channel.middlewares.ts` → `checkChannelExistAndUserIsMember`, `checkChannelExistOnly`: `findUnique` → thêm `deletedAt: null` (dùng `findFirst`) → kênh đã đóng trả 404.

### Services

- `channel.services.ts`: mọi `channel.findUnique` khi thao tác trên kênh (detail, messages, invite, join, accept, role, kick, leave...).
- `workspace.services.ts`: include `channels` trong workspace detail (3 chỗ) → `where: { deletedAt: null }`.
- `search.services.ts`: `channelWhere` → thêm `deletedAt: null`.
- `redis.services.ts`: `channel.findFirst` (last message / permission context).
- `user.services.ts`: `channel.findFirst` (DM list, không ảnh hưởng nhưng thêm cho chắc).
- `syncWorkspaceMember`: các `tx.channelMember.count` phải join `channel: { workspaceId, deletedAt: null }`.

### Socket

- `channel.events.ts` `getChannelContext` + 2 `channel.findUnique` → lọc `deletedAt: null`.

---

## 4. Phases

### Phase 1 - Server: schema + service đóng kênh

- Schema + migration + `prisma generate`.
- `channelServices.closeChannel(channelId, actorId)`:
  1. Tìm channel active, group (chặn DM).
  2. Lấy role actor: phải `OWNER`.
  3. Đếm channel active còn lại trong workspace; nếu <= 1 → 400 `Không thể xóa kênh cuối cùng của workspace`.
  4. Transaction: set `deletedAt = now(), deletedById = actorId`; `syncWorkspaceMember` cho từng member ACTIVE.
  5. Sau commit: invalidate Redis (unread, active channel, members, permission context).
- Controller + route `DELETE /channels/:channelId` với `channelMemberValidator` (+ role check trong service).

### Phase 2 - Lọc `deletedAt` toàn hệ thống

- Sửa hết các chỗ ở mục 3.
- Test: kênh đã đóng không xuất hiện ở workspace detail, search, unread, socket payload.

### Phase 3 - Socket

- Event `channel_deleted` gửi tới từng member ACTIVE qua room `user:{id}` (kèm `channelId`, `channelName`, `workspaceId`).
- Client handler: nếu đang mở kênh đó → `useChannelStore.reset()`; invalidate `["workspace", id]`, `["workspaceList"]`, `["unreadChannel"]`.

### Phase 4 - Client

- `channel.api.ts`: `closeChannel(channelId)` → `DELETE /channels/:channelId`.
- `ChannelSettingsModal` tab "Nâng cao": OWNER thấy row "Xóa kênh" (button danger enabled) → modal nhập tên kênh (`Modal` + `Input`, so khớp `channelName`) → gọi mutation.
- ADMIN/MEMBER giữ row "Rời khỏi kênh".

### Phase 5 - Verify

- `tsc --noEmit` + eslint 2 phía.
- E2E: OWNER xóa kênh; kênh biến mất với mọi member; kênh cuối bị chặn; ADMIN không thấy nút; kênh đã xóa không lọt search/unread.

---

## 5. Rủi ro / lưu ý

- Soft delete dễ sót filter → phase 2 phải rà hết các điểm ở mục 3, đặc biệt include lồng và socket.
- Tên kênh có thể bị chiếm bởi kênh đã xóa (không có unique ở `Channel.name` nên không lỗi, nhưng danh sách khôi phục sau này cần phân biệt).
- File attachment vật lý vẫn còn trên storage (hệ thống chưa có cơ chế unlink) - chấp nhận ở phase này.
- Chưa có UI khôi phục kênh; soft delete chỉ để bảo toàn data.
