# UI tab "Link mời" (channel) - Thiết kế

> Vị trí: `ChannelSettingsModal` → submenu **Thành viên** → item **Link mời** (`key: "invite-link"`).
> Mục tiêu: quản lý link mời của channel với 2 chế độ: **không hết hạn** và **có hạn sử dụng**.
> Entry point phụ: text "Cài đặt" cạnh hint trong `InviteLinkSection` của `ChannelMemberModal` mở thẳng tab này.

---

## 1. Schema / API hiện có (đã rà code)

### 1.1 DB - `ChannelInvite` (`server/prisma/schema.prisma` ~266)

| Field | Type | Ghi chú |
|---|---|---|
| `id` | BigInt PK | |
| `code` | String unique(32) | Chính là token trên URL `/invite/:code` |
| `channelId` | BigInt | |
| `status` | `ChannelInviteStatus` | `ACTIVE` / `REVOKED` |
| `expiresAt` | DateTime? | **`null` = không hết hạn** |
| `createdById` | BigInt | |
| `createdAt` / `updatedAt` | DateTime | |
| `revokedAt` / `revokedById` | DateTime? / BigInt? | |

Mỗi channel chỉ nên có 1 link ACTIVE tại một thời điểm (service revoke link cũ khi tạo mới).

### 1.2 Endpoint (đều nằm trong `channel.routes.ts`)

| Method | Path | Body / Params | Quyền |
|---|---|---|---|
| GET | `/channels/:channelId/link` | - | `canManageMembersValidator` |
| POST | `/channels/:channelId/link` | `{ ttlSeconds?: number \| null }` | `canManageMembersValidator` |
| PATCH | `/channels/:channelId/link/:code/revoke` | `code` từ path | `canManageMembersValidator` |

Quy ước TTL trong `channelServices.createInviteLink`:

- `ttlSeconds = undefined` → mặc định **7 ngày**
- `ttlSeconds = null` → **không hết hạn**
- `ttlSeconds = n` → hết hạn sau n giây

Response:

- GET → `{ url: string, expiresAt: string | null }`
- POST → `{ code, url, expiresAt: string | null, createdAt }`
- PATCH revoke → `{ code, status, revokedAt }`

### 1.3 Khoảng trống phía client

`channel.api.ts` hiện chỉ có `getLinkInviteChannel(channelId)`. Thiếu:

```ts
createLinkInviteChannel: (channelId: string, ttlSeconds: number | null) =>
  Http.post<SuccessResponse<{ code: string; url: string; expiresAt: string | null; createdAt: string }>>(
    `/channels/${channelId}/link`,
    { ttlSeconds },
  ),

revokeLinkInviteChannel: (channelId: string, code: string) =>
  Http.patch<SuccessResponse<{ code: string; status: string; revokedAt: string | null }>>(
    `/channels/${channelId}/link/${code}/revoke`,
  ),
```

> Vấn đề cần chốt: GET `/link` **không trả `code`** nên client không có code để revoke.
> Đề xuất: sửa server trả thêm `code` trong `getActiveInviteLink` (1 dòng), hoặc client
> tách code từ `url` (fragile nếu domain đổi). Khuyến nghị: trả thêm `code`.

---

## 2. Thiết kế UI

### 2.1 Layout tab "Link mời"

```
┌───────────────────────────────────────────────────────────┐
│ Link mời của kênh #general                                │
│ Ai có link đều có thể tham gia kênh (nếu còn quyền truy cập)│
│                                                           │
│ Link hiện tại                                             │
│ ┌─────────────────────────────────────┐ ┌──┐  Thu hồi     │
│ │ http://localhost:5173/invite/NAUu... │ │⧉ │             │
│ └─────────────────────────────────────┘ └──┘              │
│ Không hết hạn        (hoặc "Hết hạn lúc 23/12/2026 10:00") │
│                                                           │
│ ─────────────────────────────────────────────────────────  │
│ Tạo link mới                                              │
│                                                           │
│ (●) Không hết hạn                                        │
│ ( ) Có hạn sử dụng                                       │
│     [ 7 ngày  ▾ ]   (chỉ hiện khi chọn "Có hạn")           │
│                                                           │
│                              [ Tạo link mới ]             │
└───────────────────────────────────────────────────────────┘
```

### 2.2 Trạng thái

| State | Hiển thị |
|---|---|
| Đang tải (`isLoading`) | `<Spin />` + "Đang tải link mời..." |
| GET lỗi 404 (chưa có link ACTIVE) | Khối link hiện tại ẩn; chỉ hiện form "Tạo link mới" + hint "Kênh chưa có link mời nào." |
| Đã có link, `expiresAt = null` | Input + copy, hint **"Không hết hạn"**, nút **Thu hồi** |
| Đã có link, `expiresAt` có giá trị | Input + copy, hint "Hết hạn lúc `<dd/MM/yyyy HH:mm>`" (+ countdown tuỳ chọn), nút **Thu hồi** |
| Link đã quá hạn (client so `expiresAt < now`) | Ẩn input, hint "Link đã hết hạn", chỉ hiện form tạo mới |
| Đang tạo (`isLoading`) | Nút "Tạo link mới" loading |
| Đang thu hồi | Nút "Thu hồi" loading |

### 2.3 Form 2 chế độ

- `Radio.Group`:
  - `value: "never"` → label **Không hết hạn** → gửi `ttlSeconds: null`
  - `value: "expires"` → label **Có hạn sử dụng** → gửi `ttlSeconds` theo preset
- Khi `expires` chọn preset bằng `Select`:

| Label | ttlSeconds |
|---|---|
| 1 giờ | 3600 |
| 24 giờ | 86400 |
| 7 ngày (mặc định) | 604800 |
| 30 ngày | 2592000 |

- Default UI: `never` được chọn sẵn (khớp hành vi GET hiện tại thường trả `expiresAt: null` cho link scaffold).

### 2.4 Hành vi

- **Copy**: dùng `navigator.clipboard` + toast "Đã sao chép link mời" (tái dùng style `inviteLinkCopy` đã có).
- **Tạo link mới**: gọi POST → **link cũ bị revoke tự động ở server**, nên phải cảnh báo trong UI:
  `Popconfirm`: "Link cũ sẽ ngừng hoạt động. Tạo link mới?"
- **Thu hồi**: `Popconfirm` "Người đã có link sẽ không dùng được nữa. Thu hồi?" → PATCH → invalidate `["linkInviteChannel", channelId]`.
- Sau mọi mutation: `queryClient.invalidateQueries({ queryKey: ["linkInviteChannel", channelId] })`.

### 2.5 Phân quyền hiển thị

Server đã chặn bằng `canManageMembersValidator`:
- OWNER/ADMIN: mọi kênh.
- MEMBER: chỉ kênh public.

UI giữ tab "Link mời" cho mọi member mở được settings (như hiện tại), nhưng:
- Nếu `channelRole === MEMBER && isPrivate` → render `Empty` "Bạn không có quyền quản lý link mời của kênh riêng tư." và **không gọi** GET/POST (dùng `enabled` trong `useQuery`).

### 2.6 File đụng tới khi triển khai

| File | Việc |
|---|---|
| `src/apis/channel.api.ts` | thêm `createLinkInviteChannel`, `revokeLinkInviteChannel` |
| `src/pages/Workspace/components/ChannelSettingsModal/ChannelSettingsModal.tsx` | thêm nhánh `activeKey === "invite-link"` → render section mới |
| `.../section/InviteLinkSettings.tsx` (mới) | component UI chính (query + mutation + form) |
| `.../ChannelSettingsModal.module.scss` | style section (có thể tái dùng `.actionRow`…) |
| `server/src/services/channel.services.ts` | (khuyến nghị) trả thêm `code` ở `getActiveInviteLink` |

---

## 3. Quyết định đã chốt

1. Preset thời hạn cố định 4 mức: **1 giờ / 24 giờ / 7 ngày / 30 ngày**.
2. **Một link ACTIVE tại một thời điểm**: tạo link mới tự thu hồi link cũ (giữ hành vi service hiện tại), UI có `Popconfirm` cảnh báo.
3. Hiển thị **mốc hết hạn tĩnh** (`dd/MM/yyyy HH:mm`), không countdown thời gian thực.

---

## 4. Danh sách phase

| Phase | File | Nội dung |
|---|---|---|
| 1 | [01-server-active-link.md](./01-server-active-link.md) | Server trả thêm `code` ở `GET /channels/:channelId/link` |
| 2 | [02-client-api.md](./02-client-api.md) | `channel.api.ts`: `createLinkInviteChannel`, `revokeLinkInviteChannel` + preset TTL |
| 3 | [03-client-ui-section.md](./03-client-ui-section.md) | Component `InviteLinkSettings` (query, mutation, form 2 chế độ) |
| 4 | [04-client-integration.md](./04-client-integration.md) | Gắn vào `ChannelSettingsModal` + style |
| 5 | [05-verify.md](./05-verify.md) | tsc/eslint, test end-to-end, checklist |

Phụ thuộc: `1 → 2 → 3 → 4 → 5`.
