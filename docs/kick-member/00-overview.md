# Kick thành viên khỏi channel - Tổng quan & chia phase

> Mục tiêu: OWNER/ADMIN của channel có thể kick thành viên. Kick ghi `ChannelMember.status = LEFT` (giữ row + tin nhắn), đồng bộ realtime cho người bị kick và các member còn lại, và người bị kick có thể được mời lại bình thường.
> Phạm vi: **channel group (TEXT/VOICE)**. Channel DM không áp dụng.
> Thứ tự phase: **server (service/route) → server socket/notification → client API/socket → client UI → verify**.

---

## 0. Hiện trạng

### 0.1 Đã có

| Thành phần | Vị trí | Ghi chú |
|---|---|---|
| Middleware phân quyền channel | `server/src/middlewares/channel.middlewares.ts` | `channelMemberValidator`, `requireChannelAdmin`, `channelOwnerValidator` |
| Mẫu service đổi role | `channelServices.updateChannelMemberRole` | Cùng nhóm thao tác member, có invalidate cache |
| Mẫu socket theo member | `emitChannelMembersUpdated({ channelId, eventName })` | Emit từng user qua room `user:{id}` |
| Client API member | `channelApi.updateMemberRole` | Thêm `kickMember` cùng chỗ |
| UI menu member | `MemberItemChannel.tsx` | Đã có item "Xóa khỏi kênh" (đang `console.log`) |
| Danh sách member | `MemberListChannel` dùng ở `InfoChannel` + `ChannelSettingsModal` | Sửa 1 component là cả 2 nơi cập nhật |

### 0.2 Chưa có

- ~~Server: route/controller/service kick, event socket, notification type.~~ → **Đã làm (Phase 1-2).**
- ~~Client: API `kickMember`, event types, handler socket, confirm UI.~~ → **Đã làm (Phase 3-4).**
- Migration enum `channel_member_kicked` đã thêm tay vào DB bằng `prisma db execute`
  (`prisma migrate dev` không chạy được vì lịch sử migration cũ lỗi ở shadow database).

### 0.3 Quyết định thiết kế

| # | Câu hỏi | Quyết định |
|---|---|---|
| D1 | Kick xóa row hay đổi status? | **Đổi `status = LEFT`** để giữ tin nhắn và cho mời lại. |
| D2 | Ai được kick ai? | OWNER → ADMIN/MEMBER; ADMIN → MEMBER. Không kick OWNER, không tự kick. |
| D3 | Có cho kick pending invite? | Không. Pending dùng `revokeInvite` sẵn có. Kick chỉ cho member `ACTIVE`. |
| D4 | Tin nhắn của người bị kick? | **Giữ nguyên**. |
| D5 | Mời lại sau khi bị kick? | Được, như mọi user `LEFT`, và vào lại với `role = MEMBER` (kick/rời reset role). |
| D6 | Workspace membership? | **Đồng bộ qua `syncWorkspaceMember`**: bị kick khỏi kênh cuối cùng trong workspace → `WorkspaceMember.status = LEFT` (giữ row audit). Mời lại vào kênh → `ACTIVE` lại. |
| D7 | Giao thức ghi? | REST `DELETE` rồi server broadcast socket (giống recall/reaction). |
| D8 | Bảo vệ OWNER? | Không ai kick được **channel OWNER** lẫn **workspace OWNER** (400). OWNER không có chức năng rời kênh; muốn kết thúc thì đóng kênh (feature sau). |
| D9 | Thứ tự handler client? | `await queryClient.invalidateQueries(...)` trước khi dùng lại cache; hết kênh thì để `Workspace.tsx` hiện màn 403 (không tự navigate). |
| D10 | Ai nhận `channel_member_removed`? | **Tái dùng `emitChannelMembersUpdated`** với `eventName: 'channel_member_removed'` (payload giống `channel_updated`, không toast tên người bị xóa). |

### 0.4 Luồng dữ liệu

```mermaid
flowchart LR
  Menu[MemberItemChannel] -->|"kickMember(channelId, userId)"| API[channelApi]
  API -->|"DELETE /channels/:id/members/:uid"| Server
  Server -->|"status = LEFT + invalidate cache"| DB
  Server -->|"channel_member_kicked (user room)"| Kicked[Người bị kick]
  Server -->|"channel_member_removed (user room)"| Others[Member còn lại]
  Kicked -->|"toast + reset store nếu đang mở"| Client
  Others -->|"invalidate channelDetail"| Client
```

---

## Danh sách phase

| Phase | File | Nội dung | Trạng thái |
|---|---|---|---|
| 1 | [01-server-api.md](./01-server-api.md) | Service `kickChannelMember`, controller, route `DELETE` | ✅ |
| 2 | [02-server-socket.md](./02-server-socket.md) | Notification type, emit `channel_member_kicked` / `channel_member_removed` | ✅ |
| 3 | [03-client-api-socket.md](./03-client-api-socket.md) | `channelApi.kickMember`, event types, handler trong `useSocketChannel` | ✅ |
| 4 | [04-client-ui.md](./04-client-ui.md) | Menu kick theo quyền, confirm, invalidate cache, toast | ✅ |
| 5 | [05-verify.md](./05-verify.md) | tsc/eslint, test end-to-end, checklist | ⏳ test thủ công |

Phụ thuộc: `1 → 2 → 3 → 4 → 5`.
