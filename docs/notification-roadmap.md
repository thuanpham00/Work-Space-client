# Kế hoạch bổ sung Notification (3 Phase)

> Tài liệu thiết kế notification cho các hành động quản trị channel & workspace.
> Trạng thái: **Phase 1 (A1/A2) + Phase 2 (A3–A7) + Phase 3 (B1) đã implement** — tất cả đều có toast + chuông.

---

## 0. Bối cảnh & hiện trạng

### 0.1 Hạ tầng notification đã có (server)

| Thành phần | Vị trí | Ghi chú |
|---|---|---|
| Enum DB `notification_type` | `server/prisma/schema.prisma` | 10 type, map sang snake_case (`channel_invited`, ...) |
| Enum TS | `server/src/constants/enum.ts` | `NotificationType` — dùng để type cho Prisma |
| Service CRUD | `server/src/services/notification.services.ts` | `createNotification`, `createManyNotifications`, `listNotifications`, `markAsRead`, `markAllAsRead` |
| Helper push | `server/src/socket/events/utils.events.ts` | `pushNotification()` → ghi DB, trả về `NotificationResponse` |
| Helper push + emit | `server/src/socket/events/utils.events.ts` | `emitToUserAndPushNotification()` → ghi DB **và** emit socket |
| Emit theo user | `server/src/socket/events/utils.events.ts` | `emitToUser(userId, event, payload)` → room `user:{id}` |
| Event theo channel | `server/src/socket/events/channel.events.ts` | `emitChannelMembersUpdated()` → emit cho từng member ACTIVE |
| Event theo workspace | `server/src/socket/events/workspace.events.ts` | `emitWorkspaceMembersUpdated()` → emit cho member ACTIVE **online** |

### 0.2 Hạ tầng notification phía client

| Thành phần | Vị trí | Ghi chú |
|---|---|---|
| Enum type | `client/src/types/notification.type.ts` | `NotificationType` — phải mirror server |
| Chuông | `client/src/components/Notification/NotificationBell.tsx` | Query `["notificationList", token, query]`, `staleTime` 5 phút |
| Tên event | `client/src/Hooks/events.ts` | `ServerToClientEvents` + `SOCKET_LISTEN_EVENT` |
| Global hook | `client/src/Hooks/global/useChannelMembershipSocketGlobal.ts` | Toast + invalidate `["notificationList", token]` |

### 0.3 Hạn chế quan trọng cần biết trước khi thiết kế

> ⚠️ **Chuông KHÔNG có event realtime riêng `notification_new`.**
>
> Chuông chỉ được refresh khi client invalidate query `["notificationList", token]`.
> Hiện các flow noti (mời kênh, duyệt yêu cầu...) đã bắn event socket riêng
> (`channel_invited`, `channel_request_resolved`, ...) → global hook invalidate chuông.
>
> → **Bắt buộc**: mỗi notification mới phải đi kèm 1 event socket riêng để user nhận được.
> Không có event → user offline lúc đó không bao giờ thấy noti (dù đã lưu DB).

### 0.4 Hai khái niệm tách biệt (rất quan trọng khi thiết kế)

| Khái niệm | Ý nghĩa | Khi nào dùng |
|---|---|---|
| **Toast realtime** | Message pop-up tức thì, **không lưu DB** | Sự kiện hiếm & mang tính cá nhân (quyền của chính mình bị đổi) |
| **Notification row** | Bản ghi trong bảng `notifications`, hiện ở chuông | Sự kiện cần nhớ lại sau (không nhìn thấy lúc realtime) |

Không phải sự kiện nào cũng cần cả hai. Ví dụ đổi tên kênh → **chỉ socket event** (UI tự cập nhật),
không tạo notification row (spam), cũng không toast (đã thấy ở header).

---

## 1. Danh sách notification đề xuất

### Nhóm A — Hành động trên channel

> **Ghi chú**: A3–A7 đều đến từ **cùng 1 API** `PATCH /channels/:id` (chỉ khác field trong body).
> Vì vậy đã **gộp lại** theo *nhánh field* thay vì theo *kịch bản*:
> - `isPrivate` đổi → A4 + A6 + A7 → `CHANNEL_PRIVACY_UPDATED`
> - `name` / `description` / `categoryId` đổi → A3 + A5 → `CHANNEL_INFO_UPDATED`

| # | Hành động | API | Người nhận | Type | Toast | Chuông | Trạng thái |
|---|---|---|---|---|---|---|---|
| A1 | Gán quyền ADMIN | `PATCH /channels/:id/members/:userId/role` | Người được gán | `CHANNEL_ROLE_GRANTED` | ✅ | ✅ | ✅ Xong (Phase 1) |
| A2 | Gỡ quyền ADMIN | `PATCH /channels/:id/members/:userId/role` | Người bị gỡ | `CHANNEL_ROLE_REVOKED` | ✅ | ✅ | ✅ Xong (Phase 1) |
| A3 | Đổi tên / mô tả / category kênh | `PATCH /channels/:id` | Tất cả member ACTIVE (trừ actor) | `CHANNEL_INFO_UPDATED` | ✅ | ✅ | ✅ Xong (Phase 2) |
| A4 | Đổi riêng tư kênh (public ↔ private) | `PATCH /channels/:id` | Tất cả member ACTIVE (trừ actor) | `CHANNEL_PRIVACY_UPDATED` | ✅ | ✅ | ✅ Xong (Phase 2) |
| A5 | Đổi tên kênh (ghi đè tên cũ) | `PATCH /channels/:id` | — | (dùng A3) | ✅ | ✅ | ✅ Xong |
| A6 | Kênh chuyển public → private | `PATCH /channels/:id` | — | (dùng A4) | ✅ | ✅ | ✅ Xong |
| A7 | Kênh chuyển private → public | `PATCH /channels/:id` | — | (dùng A4) | ✅ | ✅ | ✅ Xong |

### Nhóm B — Hành động trên workspace

| # | Hành động | API | Người nhận | Type mới | Toast | Chuông |
|---|---|---|---|---|---|---|
| B1 | Đổi policy tạo kênh / cập nhật workspace (tên, mô tả, avatar) | `PATCH /workspaces/:id` | Tất cả member workspace (trừ actor) | `WORKSPACE_POLICY_UPDATED` | ✅ | ✅ | ✅ Xong (Phase 3) |

### Nhóm C — Hành động chưa có API (chờ backend có route)

| # | Hành động | Trạng thái |
|---|---|---|
| C1 | Kick thành viên khỏi kênh | ❌ Chưa có route/API |
| C2 | User tự rời kênh | ❌ Chưa có route/API |
| C3 | Xoá kênh | ❌ Chưa có route/API |

---

## 2. Phase 1 — Notification đổi quyền (gán/gỡ ADMIN)

> **Mục tiêu**: người được cấp quyền / bị gỡ quyền biết được ngay.

### 2.1 Vì sao làm trước

- Thay đổi *quyền* → có hậu quả rõ ràng (thêm được quyền duyệt request, mời, sửa kênh...).
- Chỉ 1 người nhận → không lo spam, không lo hiệu năng.
- Server **đã có sẵn** event `channel_member_role_updated` → chỉ thiếu lớp notification.

### 2.2 Thay đổi phía server

**a) Thêm enum DB** — `server/prisma/schema.prisma`

```prisma
enum NotificationType {
  // ... các type hiện có
  CHANNEL_ROLE_GRANTED @map("channel_role_granted")
  CHANNEL_ROLE_REVOKED @map("channel_role_revoked")
}
```

**b) Migration** — `server/prisma/migrations/2026xxxx_add_channel_role_notification/migration.sql`

```sql
-- Add CHANNEL_ROLE_GRANTED / CHANNEL_ROLE_REVOKED to notification_type enum
ALTER TYPE "notification_type" ADD VALUE IF NOT EXISTS 'channel_role_granted';
ALTER TYPE "notification_type" ADD VALUE IF NOT EXISTS 'channel_role_revoked';
```

> Theo đúng pattern migration `20261108_add_channel_request_sent_notification` đã dùng.

**c) Enum TS** — `server/src/constants/enum.ts`

```ts
export enum NotificationType {
  // ... các type hiện có
  CHANNEL_ROLE_GRANTED = 'CHANNEL_ROLE_GRANTED',
  CHANNEL_ROLE_REVOKED = 'CHANNEL_ROLE_REVOKED'
}
```

**d) Hàm notify** — `server/src/socket/events/channel.events.ts`

```ts
/**
 * Flow: Owner cấp / gỡ quyền ADMIN cho thành viên.
 *
 * → Người nhận nhận toast realtime + 1 dòng trong chuông.
 */
export const notifyChannelMemberRoleUpdated = async (params: {
  channelId: bigint
  targetUserId: bigint
  actorId: bigint
  newRole: ChannelMemberRole
}): Promise<void> => {
  try {
    const [ctx, actor] = await Promise.all([
      getChannelContext(params.channelId),
      getUserBrief(params.actorId)
    ])

    const isGranted = params.newRole === ChannelMemberRole.ADMIN

    await pushNotification({
      userId: params.targetUserId,
      type: isGranted ? NotificationType.CHANNEL_ROLE_GRANTED : NotificationType.CHANNEL_ROLE_REVOKED,
      title: isGranted
        ? `Bạn được cấp quyền quản trị ${ctx.channelName ?? 'kênh chat'}`
        : `Bạn bị gỡ quyền quản trị ${ctx.channelName ?? 'kênh chat'}`,
      body: isGranted
        ? `${actor.name} đã cấp cho bạn quyền quản trị ${ctx.channelName ?? 'kênh chat'}`
        : `${actor.name} đã gỡ quyền quản trị của bạn ở ${ctx.channelName ?? 'kênh chat'}`,
      actorId: params.actorId,
      channelId: params.channelId,
      workspaceId: ctx.workspaceId ? BigInt(ctx.workspaceId) : null,
      metadata: {
        channelName: ctx.channelName,
        workspaceId: ctx.workspaceId,
        role: params.newRole,
        action: isGranted ? 'granted' : 'revoked'
      }
    })

    // Event realtime → client toast + refresh chuông
    emitToUser(params.targetUserId, 'channel_role_updated', {
      channelId: ctx.channelId,
      channelName: ctx.channelName,
      workspaceId: ctx.workspaceId,
      role: params.newRole,
      action: isGranted ? 'granted' : 'revoked',
      actorId: actor.id,
      actorName: actor.name,
      actorAvatar: actor.avatar
    })
  } catch (err) {
    console.error('[channel.events] notifyChannelMemberRoleUpdated thất bại:', err)
  }
}
```

**e) Gọi từ controller** — `server/src/controllers/channel.controller.ts`

```ts
export const updateChannelMemberRoleController = async (req: AuthenticatedRequest, res: Response) => {
  // ... code hiện có

  // Báo người bị đổi role (toast + chuông)
  await notifyChannelMemberRoleUpdated({
    channelId: BigInt(channelId),
    targetUserId: BigInt(userId),
    actorId: BigInt(actorId),
    newRole: role as ChannelMemberRole
  })
}
```

### 2.3 Thay đổi phía client

**a) Tên event** — `client/src/Hooks/events.ts`

```ts
// Trong ServerToClientEvents
channel_role_updated: ChannelRoleUpdatedPayload

// Payload
export type ChannelRoleUpdatedPayload = {
  channelId: string;
  channelName: string | null;
  workspaceId: string | null;
  role: ChannelMemberRole;
  action: 'granted' | 'revoked';
  actorId: string;
  actorName: string;
  actorAvatar: string | null;
};

// Trong SOCKET_LISTEN_EVENT
CHANNEL_ROLE_UPDATED: "channel_role_updated",
```

**b) Enum type** — `client/src/types/notification.type.ts`

```ts
export enum NotificationType {
  // ... các type hiện có
  CHANNEL_ROLE_GRANTED = "CHANNEL_ROLE_GRANTED",
  CHANNEL_ROLE_REVOKED = "CHANNEL_ROLE_REVOKED",
}
```

**c) Toast + refresh chuông** — `client/src/Hooks/global/useChannelMembershipSocketGlobal.ts`

```ts
const handleChannelRoleUpdated = (data: ChannelRoleUpdatedPayload) => {
  const isGranted = data.action === 'granted'

  notification[isGranted ? 'success' : 'warning']({
    message: isGranted
      ? `Bạn được cấp quyền quản trị ${data.channelName ?? 'kênh chat'}`
      : `Bạn bị gỡ quyền quản trị ${data.channelName ?? 'kênh chat'}`,
    description: `${data.actorName} đã ${isGranted ? 'cấp cho bạn' : 'gỡ quyền của bạn'} ở ${data.channelName ?? 'kênh chat'}`,
    placement: 'topRight',
    duration: 4
  })

  invalidateNotification()          // refresh chuông
  invalidateChannelRequest(data.channelId)  // role ảnh hưởng quyền mời/moderate
}
```

> ⚠️ **Lưu ý**: `invalidateChannelRequest` chỉ có tác dụng khi `data.channelId` khớp channel đang mở.
> Chuông query key là `["notificationList", token, query]` — `invalidateNotification()` dùng
> `["notificationList", token]` (prefix) → invalidate được hết. ✅

**d) Click chuông → nhảy vào kênh** — `client/src/components/Notification/NotificationBell.tsx`

```ts
if (
  item.type === NotificationType.CHANNEL_ROLE_GRANTED ||
  item.type === NotificationType.CHANNEL_ROLE_REVOKED
) {
  const channelId = item.channelId
  const workspaceId = item.workspaceId
  if (channelId && workspaceId) {
    chooseChannelWorkspace(workspaceId, channelId, item.channelName ?? '', workSpaceRole, channelRole, isPrivate)
    navigate(`/workspaces/${workspaceId}`)
  }
}
```

> `chooseChannelWorkspace` cần `workSpaceRole` + `channelRole` + `isPrivate`.
> Lấy từ `useChannelStore` hiện tại hoặc để `Workspace.tsx` tự resolve khi vào workspace.

### 2.4 Checklist Phase 1

- [x] `schema.prisma`: thêm 2 enum value
- [x] Migration SQL (`20261203_add_channel_role_notification`) — **đã apply lên DB**
- [x] `server/src/constants/enum.ts`: thêm 2 type
- [x] `server/src/socket/events/channel.events.ts`: `notifyChannelMemberRoleUpdated`
- [x] `server/src/controllers/channel.controller.ts`: gọi hàm notify (chỉ khi `result.changed === true`)
- [x] `client/src/Hooks/events.ts`: payload + `SOCKET_LISTEN_EVENT`
- [x] `client/src/types/notification.type.ts`: thêm 2 type
- [x] `client/src/Hooks/global/useChannelMembershipSocketGlobal.ts`: toast + invalidate
- [x] `client/src/components/Notification/NotificationBell.tsx`: click → nhảy kênh
- [x] Chạy `npx prisma generate` + migration
- [x] Typecheck + lint client & server

#### Ghi chú triển khai Phase 1

- `updateChannelMemberRole` trả về thêm field `changed: boolean` → controller chỉ gọi
  `notifyChannelMemberRoleUpdated` khi `changed === true` (tránh tạo noti thừa khi
  bấm set lại role cũ).
- **Click chuông KHÔNG gọi API thêm.** Client đã có sẵn data channel
  (`categories[].channels[]` → `role`, `isPrivate`) trong query `["workspace", id]` →
  `NotificationBell` chỉ `navigate('/workspaces/:workspaceId?channel=:channelId')`,
  `Workspace.tsx` đọc `?channel=` và tự chọn channel tương ứng từ data sẵn có.
- Toast dùng `notification.success` (gán quyền) / `notification.warning` (gỡ quyền).

---

## 3. Phase 2 — Notification cập nhật kênh (A3–A7) — ĐÃ XONG

> **Mục tiêu**: thành viên biết kênh vừa đổi thông tin (tên / mô tả / category) hoặc đổi riêng tư (public ↔ private).
>
> **Quyết định thiết kế**: A3–A7 đều đến từ **cùng 1 API** `PATCH /channels/:id` → gộp thành **2 nhánh**:
> - `isPrivate` đổi → `CHANNEL_PRIVACY_UPDATED` (A4 + A6 + A7)
> - `name` / `description` / `categoryId` đổi → `CHANNEL_INFO_UPDATED` (A3 + A5)

### 3.1 Thay đổi phía server

**a) Enum DB + migration** — đã apply

```prisma
CHANNEL_PRIVACY_UPDATED  @map("channel_privacy_updated")
CHANNEL_INFO_UPDATED     @map("channel_info_updated")
```

Migration: `server/prisma/migrations/20261205_add_channel_update_notification/migration.sql`

**b) Enum TS** — `server/src/constants/enum.ts`

```ts
CHANNEL_PRIVACY_UPDATED = 'CHANNEL_PRIVACY_UPDATED',
CHANNEL_INFO_UPDATED = 'CHANNEL_INFO_UPDATED',
```

**c) Service trả về giá trị CŨ** — `server/src/services/channel.services.ts`

`updateChannel` đã có sẵn `existingChannel` → không tốn query thêm, chỉ trả thêm field `previous`:

- `previous.name`, `previous.description`, `previous.categoryId`, `previous.isPrivate`

→ Controller so sánh `previous` vs giá trị mới để biết **field nào thực sự đổi** → không tạo noti thừa khi bấm "Lưu" mà không sửa gì.

**d) Hàm notify** — `server/src/socket/events/channel.events.ts`

`notifyChannelUpdated({ channelId, actorId, action, isPrivate, changedFields })`:

1. Tạo notification cho **TẤT CẢ member ACTIVE (trừ actor)** — type `CHANNEL_PRIVACY_UPDATED` hoặc `CHANNEL_INFO_UPDATED`
2. Emit socket `channel_updated` cho **tất cả member (kể cả actor)** → UI tự cập nhật + client bắn toast

> Dùng `pushNotification` từng user (không dùng `createManyNotifications`) vì `metadata` cần
> `workspaceRole` / `channelRole` **riêng của từng user** → `NotificationBell` nhảy đúng kênh với đúng quyền (giống flow A1/A2).
> `workspaceRole` lấy bằng **1 query** cho toàn bộ member → không N+1.
> Loại trừ actor khỏi notification (người vừa bấm "Lưu" đã tự thấy thay đổi), nhưng **vẫn emit socket cho actor**.

**e) Controller** — `server/src/controllers/channel.controller.ts`

- `privacyChanged = previous.isPrivate !== channel.isPrivate`
- `changedFields` = các field thực sự đổi (`name` / `description` / `categoryId`)
- `action` = `privacy_updated` (ưu tiên) → `info_updated` → `null`
- `action === null` → **không tạo noti, không toast**, chỉ `emitChannelMembersUpdated` để sync UI

### 3.2 Thay đổi phía client

- `types/notification.type.ts`: `CHANNEL_PRIVACY_UPDATED`, `CHANNEL_INFO_UPDATED`
- `Hooks/events.ts`: mở rộng `ChannelUpdatedPayload` → thêm `action?`, `changedFields?`, `actorId?`
- `Hooks/global/useSocketChannel.ts`: `handleChannelUpdated` → toast theo `action` + `invalidateNotification()`
  - `privacy_updated` → `notification.warning`
  - `info_updated` → `notification.info` (mô tả field đã đổi: tên / mô tả / nhóm kênh)
  - **Bỏ qua toast nếu `actorId === currentUserId`** (chính mình là người thực hiện)
- `components/Notification/NotificationBell.tsx`: click `CHANNEL_PRIVACY_UPDATED` / `CHANNEL_INFO_UPDATED` → `chooseChannelWorkspace(...)` + `navigate('/workspaces/:workspaceId')`

### 3.3 Checklist Phase 2

- [x] `schema.prisma` + migration `20261205_add_channel_update_notification` — **đã apply lên DB**
- [x] `server/src/constants/enum.ts`
- [x] `server/src/services/channel.services.ts`: `updateChannel` trả `previous`
- [x] `server/src/socket/events/channel.events.ts`: `notifyChannelUpdated`
- [x] `server/src/controllers/channel.controller.ts`: gọi notify theo nhánh field
- [x] Client: `events.ts` + `notification.type.ts` + `useSocketChannel.ts` + `NotificationBell.tsx`
- [x] Chạy `npx prisma generate` + `npx prisma migrate deploy`
- [x] Typecheck + lint client & server

#### Ghi chú triển khai Phase 2

- Socket **tái dùng event `channel_updated`** đã có sẵn (client đã listen) — chỉ **mở rộng payload** thêm `action` / `changedFields` / `actorId` → **không tạo event mới**.
- `metadata` của notification có `workspaceRole` + `channelRole` + `isPrivate` + `channelName` → `NotificationBell` dùng để nhảy đúng kênh (tái dụng pattern A1/A2).
- Khi không có field nào đổi → **không tạo noti, không toast** (chỉ invalidate cache UI).

---

## 4. Phase 3 — Notification đổi policy tạo kênh workspace — ĐÃ XONG

> **Mục tiêu**: thành viên workspace biết ai còn được tạo kênh.

### 4.1 Vì sao làm cuối

- Ảnh hưởng **gián tiếp**, không gấp về mặt thời gian thực.
- Ít người quan tâm → chuông là đủ, nhưng vẫn **có toast** để đồng bộ với các flow khác.

### 4.2 Thay đổi phía server

**a) Enum DB + migration** — đã apply

```prisma
WORKSPACE_POLICY_UPDATED @map("workspace_policy_updated")
```

Migration: `server/prisma/migrations/20261205_add_workspace_policy_notification/migration.sql`

**b) Enum TS** — `server/src/constants/enum.ts`

```ts
WORKSPACE_POLICY_UPDATED = 'WORKSPACE_POLICY_UPDATED'
```

**c) Service trả giá trị CŨ** — `server/src/services/workspace.services.ts`

`updateWorkspace` lấy `channelCreationPolicy` cũ **trước khi update** → trả thêm field `previousPolicy`.

→ Controller so sánh `previousPolicy !== channelCreationPolicy` → **chỉ tạo notification khi policy thực sự đổi**
(bấm "Lưu" mà policy vẫn vậy → không tạo noti, tránh spam chuông).

**d) Hàm notify** — `server/src/socket/events/workspace.events.ts`

`notifyWorkspacePolicyUpdated({ workspaceId, actorId, policy, previousPolicy })`:

- Lấy workspace + actor (`getUserBrief`)
- Lấy member ACTIVE của workspace → **loại trừ actor** (người vừa bấm "Lưu" đã tự thấy)
- `pushNotification` cho từng member với type `WORKSPACE_POLICY_UPDATED`
- `metadata`: `workspaceName`, `policy`, `previousPolicy`, `workspaceRole`, `actorId`, `actorName`

**e) Socket mang thêm policy mới** — `server/src/socket/events/workspace.events.ts`

`emitWorkspaceMembersUpdated` được mở rộng thêm param `extra` → controller truyền `extra: { policy }`.

→ Client nhận được policy mới ngay trong payload `workspace_updated` để hiển thị toast.

**f) Controller** — `server/src/controllers/workspace.controller.ts`

```ts
emitWorkspaceMembersUpdated({
  workspaceId: BigInt(workspaceId),
  eventName: 'workspace_updated',
  extra: { policy: workspace?.channelCreationPolicy ?? policy }
})

if (workspace && workspace.previousPolicy !== workspace.channelCreationPolicy) {
  await notifyWorkspacePolicyUpdated({ workspaceId, actorId, policy, previousPolicy })
}
```

### 4.3 Thay đổi phía client

- `types/notification.type.ts`: `WORKSPACE_POLICY_UPDATED`
- `Hooks/events.ts`: `WorkspaceUpdatedPayload` → thêm `policy?: ChannelCreationPolicy`
- `Hooks/global/useSocketChannel.ts`: `handleWorkspaceUpdated` → **toast** + `invalidateNotification()`
  - Toast: "Chính sách tạo kênh đã thay đổi" + mô tả policy mới (chỉ Owner / tất cả thành viên)
- `components/Notification/NotificationBell.tsx`: click `WORKSPACE_POLICY_UPDATED` → `navigate('/workspaces/:workspaceId')`

### 4.4 Checklist Phase 3

- [x] `schema.prisma` + migration `20261205_add_workspace_policy_notification` — **đã apply lên DB**
- [x] `server/src/constants/enum.ts`
- [x] `server/src/services/workspace.services.ts`: `updateWorkspace` trả `previousPolicy`
- [x] `server/src/socket/events/workspace.events.ts`: `notifyWorkspacePolicyUpdated` + `extra` cho `emitWorkspaceMembersUpdated`
- [x] `server/src/controllers/workspace.controller.ts`: gọi notify khi policy thực sự đổi
- [x] Client: `events.ts` + `notification.type.ts` + `useSocketChannel.ts` + `NotificationBell.tsx`
- [x] Chạy `npx prisma generate` + `npx prisma migrate deploy`
- [x] Typecheck + lint client & server

#### Ghi chú triển khai Phase 3

- Socket **dùng event `workspace_updated`** — đổi tên từ `workspace_channel_creation_policy_updated` vì payload nay mang cả avatar / tên / mô tả workspace (không chỉ policy).
- `emitWorkspaceMembersUpdated` chỉ emit cho user **ONLINE** (lọc qua `isUserOnline`) → user offline **vẫn thấy noti** khi mở app (đọc từ DB).
- Loại trừ actor khỏi notification nhưng socket vẫn emit cho actor → UI của chính họ cập nhật (nút "+ tạo kênh" bật/tắt).

---

## 5. Ghi chú kỹ thuật dùng chung cho cả 3 phase

### 5.1 Pattern chuẩn (theo `notifyChannelJoinApproved` hiện có)

```
Controller
  └─> services.xxx()            // ghi DB
  └─> notifyXxx()                // socket/events/xxx.events.ts
        ├─> pushNotification()   // ghi DB notification + trả về
        └─> emitToUser()         // emit socket event riêng
```

### 5.2 `getChannelContext` vs `getChannelAdminIds`

- `getChannelContext(channelId)` → `{ channelId, channelName, workspaceId, inviteToken }`
- `getChannelAdminIds(channelId, excludeUserId?)` → danh sách userId role OWNER/ADMIN, ACTIVE

Với Phase 2 cần danh sách **tất cả member ACTIVE** → có thể dùng
`emitChannelMembersUpdated` pattern (query `channel.members` với `status: ACTIVE`).

### 5.3 Client invalidate — pattern chuẩn

```ts
const invalidateNotification = () => {
  queryClient.invalidateQueries({ queryKey: ['notificationList', accessToken] })
}
```

Chuông query là `['notificationList', token, query]` → invalidate theo prefix `['notificationList', token]`
sẽ khớp được hết các page. ✅

### 5.4 Rủi ro cần tránh

| Rủi ro | Cách tránh |
|---|---|
| Spam chuông khi đổi tên kênh | Phase 2 chỉ noti khi `isPrivate` **thực sự đổi**, không noti khi đổi tên/mô tả |
| Toast ồn khi nhiều người cùng thao tác | Chỉ toast cho A1/A2 (1 người nhận). Phase 2 dùng `createMany` + toast gộp |
| Notification trùng mỗi lần bấm lại | Check `isPrivate` mới ≠ `isPrivate` cũ mới tạo noti |
| Chuông không refresh | Nhớ `pushNotification` **luôn** đi kèm `emitToUser` với event riêng |
| Enum DB lệch với enum TS | Sửa cả `schema.prisma` + `constants/enum.ts` + chạy `prisma generate` + migration |

### 5.5 Kiểm thử tay (manual test checklist)

- [ ] Owner gán ADMIN cho member → member thấy toast + 1 dòng chuông
- [ ] Owner gỡ ADMIN khỏi member → member thấy toast + 1 dòng chuông
- [ ] Click vào dòng chuông → nhảy đúng workspace + channel
- [ ] Member mở chuông ở tab khác → vẫn thấy noti (đồng bộ qua socket)
- [ ] User offline lúc được gán quyền → mở app thấy noti trong chuông (đọc từ DB)
- [ ] Đổi kênh sang riêng tư → tất cả member (trừ người thực hiện) thấy toast + chuông
- [ ] Đổi kênh sang công khai → tất cả member (trừ người thực hiện) thấy toast + chuông
- [ ] Đổi tên kênh → tất cả member (trừ người thực hiện) thấy toast + chuông
- [ ] Bấm "Lưu" mà không sửa gì → **không** sinh noti, **không** toast
- [ ] Người thực hiện thấy UI tự cập nhật nhưng **không** bị toast của chính mình
- [ ] Click dòng chuông `CHANNEL_PRIVACY_UPDATED` / `CHANNEL_INFO_UPDATED` → nhảy đúng kênh
- [ ] Đổi policy workspace → tất cả member (trừ người thực hiện) thấy toast + dòng chuông
- [ ] Bấm "Lưu" policy mà không đổi gì → **không** sinh noti
- [ ] Click dòng chuông `WORKSPACE_POLICY_UPDATED` → nhảy vào đúng workspace
