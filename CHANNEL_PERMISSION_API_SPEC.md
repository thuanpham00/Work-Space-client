# Đặc tả phân quyền API Channel

> Yêu cầu backend bổ sung/sửa middleware check theo bảng quyền dưới đây.

## 1. Bảng quyền

| Hành động | Kênh public | Kênh private |
|---|---|---|
| Mở modal quản lý thành viên | Admin + Member | Admin + Member |
| Xem danh sách bạn bè để mời | Admin + Member | **Admin only** |
| Gửi lời mời vào kênh | Admin + Member | **Admin only** |
| Tạo / thu hồi link mời | Admin + Member | **Admin only** |
| Xem danh sách lời duyệt | **Admin only** | **Admin only** |
| Duyệt / từ chối yêu cầu tham gia | **Admin only** | **Admin only** |

**Nguyên tắc:**
- `channelRole = ADMIN` → mọi quyền, mọi kênh.
- `channelRole = MEMBER`:
  - Kênh **public** (`isPrivate = false`): được mời bạn bè, tạo/thu hồi link mời.
  - Kênh **private** (`isPrivate = true`): không được gọi endpoint quản lý thành viên nào.
  - **Luôn không** được xem / duyệt / từ chối lời mời.

> Lý do: `MEMBER` mời vào kênh public = cấp quyền xem nội dung vốn dành cho mọi thành viên workspace. `MEMBER` mời vào kênh private = vòng qua kiểm soát của admin. Duyệt/từ chối là quyết định về quyền truy cập của người khác → thuộc quyền quản trị.

---

## 2. Endpoint cần check middleware

Base path: `/channels/:channelId`

### 2.1. Nhóm "Mời bạn bè" — phụ thuộc `isPrivate`

| Method | Path | `ADMIN` | `MEMBER` + public | `MEMBER` + private |
|---|---|---|---|---|
| `GET` | `/channels/:id/invite-friends` | 200 | 200 | 403 |
| `POST` | `/channels/:id/invite` | 200 | 200 | 403 |
| `GET` | `/channels/:id/link` | 200 | 200 | 403 |
| `DELETE` | `/channels/:id/invites/:userId` | 200 | 200 | 403 |

```ts
// Pseudocode
canManageChannelMembers = (user, channel) => {
  if (!isMemberOfChannel(user, channel.id)) return false;   // 403
  if (channel.role === ADMIN) return true;                  // admin: mọi kênh
  return !channel.isPrivate;                                // member: chỉ kênh public
}
```

**Payload:**
- `GET /invite-friends` — query `page`, `limit`, `search` → `{ friends, totalPages, page, limit, total }`
- `POST /invite` — body `{ userId }` → `{ channelId, userId, status }`
- `DELETE /invites/:userId` → `{ channelId, userId, status }`

### 2.2. Nhóm "Lời duyệt" — chỉ ADMIN

| Method | Path | `ADMIN` | `MEMBER` (mọi kênh) |
|---|---|---|---|
| `GET` | `/channels/:id/requests` | 200 | 403 |
| `POST` | `/channels/:id/requests/:userId/approve` | 200 | 403 |
| `POST` | `/channels/:id/requests/:userId/reject` | 200 | 403 |

```ts
canApproveRequests = (user, channel) => {
  if (!isMemberOfChannel(user, channel.id)) return false;   // 403
  return channel.role === ADMIN;                            // chỉ admin, mọi kênh
}
```

**Response `GET /requests`:**

```json
{
  "requests": [
    {
      "userId": "string",
      "username": "string",
      "avatar": "string",
      "fullName": "string",
      "role": "ADMIN | MEMBER",
      "type": "invite | join",
      "invitedById": "string | null",
      "invitedByName": "string | null",
      "requestedById": "string | null",
      "invitedAt": "string (ISO date)",
      "joinedAt": "string (ISO date)"
    }
  ],
  "inviteCount": 0,
  "joinCount": 0
}
```

> `type` = `"invite"` (lời mời do admin gửi) hoặc `"join"` (yêu cầu tham gia từ user).

---

## 3. Điểm cần backend xác nhận

### 3.1. `GET /invite-friends` trả về danh sách bạn bè của user đang đăng nhập

- Hiện trả về danh sách **bạn bè cá nhân** (tên, username, avatar), không phải thành viên workspace.
- **Đề xuất**: đổi nguồn dữ liệu sang **thành viên workspace chưa thuộc channel** (giống Discord/Slack). Nếu giữ nguyên thì đảm bảo `MEMBER` chỉ thấy bạn bè của chính mình.

### 3.2. `MEMBER` mời vào kênh public → lời mời tự động `ACTIVE` hay cần admin duyệt?

- Nếu cần duyệt → `MEMBER` tạo join request mà chỉ admin duyệt → `MEMBER` (người gửi) không xem được tab "Lời duyệt" → không theo dõi được trạng thái request của chính mình.
- **Đề xuất**: kênh public, `MEMBER` mời → lời mời **tự động được chấp nhận**. Chỉ `ADMIN` mời vào kênh private mới cần duyệt.

### 3.3. `DELETE /invites/:userId` — ai được thu hồi lời mời?

- Cho phép thu hồi **lời mời do chính user gửi** (self-revoke) — luôn OK.
- `MEMBER` thu hồi lời mời của **người khác** → đề xuất **chỉ ADMIN**.

### 3.4. Endpoint không đổi quyền

| Method | Path | Ghi chú |
|---|---|---|
| `POST` | `/channels/:id/request-join` | User tự yêu cầu vào kênh — không cần role channel |
| `DELETE` | `/channels/:id/request-join` | User tự hủy yêu cầu |
| `POST` | `/channels/:id/accept-invite` | User tự accept lời mời của chính mình |
| `POST` | `/channels/:id/reject-invite` | User tự reject lời mời của chính mình |
| `GET` | `/channels/:id/status` | Dùng cho `InvitePage` — user ngoài channel cũng cần đọc |

---

## 4. Mã lỗi trả về

Frontend hiển thị toast lấy từ `error.response.data.message` (interceptor tại `src/utils/http.ts`).

| Tình huống | HTTP | Message |
|---|---|---|
| `MEMBER` gọi endpoint "Lời duyệt" | 403 | `"Bạn không đủ quyền cho thao tác này trên channel"` |
| `MEMBER` gọi endpoint "Mời bạn bè" trên kênh private | 403 | `"Bạn không đủ quyền cho thao tác này trên channel"` |
| Không phải thành viên channel | 403 | `"Bạn không phải thành viên của channel này"` |
| Không có quyền xem channel private | 403 | `"Bạn không có quyền truy cập channel này"` |

> Frontend đã chủ động chặn nên các trường hợp trên không còn gọi API → không còn toast. Middleware vẫn cần để bảo vệ khi client gọi trực tiếp.

---

## 5. Checklist đối chiếu

- [ ] `GET /channels/:id/invite-friends` → cho phép `MEMBER` nếu `isPrivate = false`
- [ ] `POST /channels/:id/invite` → cho phép `MEMBER` nếu `isPrivate = false`
- [ ] `GET /channels/:id/link` → cho phép `MEMBER` nếu `isPrivate = false`
- [ ] `DELETE /channels/:id/invites/:userId` → cho phép `MEMBER` nếu `isPrivate = false` (tối thiểu self-revoke)
- [ ] `GET /channels/:id/requests` → **chỉ ADMIN**
- [ ] `POST /channels/:id/requests/:userId/approve` → **chỉ ADMIN**
- [ ] `POST /channels/:id/requests/:userId/reject` → **chỉ ADMIN**
- [ ] Trả `403` kèm `message` tiếng Việt cho các trường hợp bị từ chối
- [ ] Xác nhận: `MEMBER` mời vào kênh public → lời mời tự động `ACTIVE` hay cần admin duyệt?

---

## 6. Thay đổi phía frontend đã làm (để đối chiếu)

| File | Thay đổi |
|---|---|
| `src/store/channelStore.ts` | Thêm `isPrivate: boolean`, truyền qua `chooseChannelWorkspace` |
| `src/pages/Workspace/Workspace.tsx` | Truyền `firstChannel.isPrivate` khi auto-select channel đầu tiên |
| `src/pages/Workspace/components/SidebarWorkspace/SidebarWorkSpace.tsx` | Truyền `ch.isPrivate` khi click channel |
| `src/pages/Invite/InvitePage.tsx` | Truyền `dataChannel.isPrivate` khi mở channel từ link mời |
| `src/pages/Workspace/components/ChannelMemberModal/ChannelMemberModal.tsx` | `canInvite = isAdminChannel \|\| !isPrivate`, `canApprove = isAdminChannel`; gate `enabled` của 3 query |

**Quy ước:** `isPrivate` lấy từ `channel.isPrivate` — đã có sẵn trong response `GET /workspaces/:id` (`categories[].channels[].isPrivate`) và `GET /channels/:id/status`.
