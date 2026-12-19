# Đóng workspace (close workspace) - Tổng quan & chia phase

> Mục tiêu: **OWNER workspace** có thể đóng workspace. Đóng workspace = **soft delete** (`Workspace.deletedAt`), giữ data, ẩn workspace khỏi mọi API/UI và chặn toàn bộ quyền truy cập.
> Phạm vi: workspace group (kèm toàn bộ channel bên trong). Không áp dụng cho DM.
> Tham chiếu mẫu: [close-channel](../close-channel/00-overview.md) (đóng kênh) và [kick-member](../kick-member/00-overview.md).

---

## 1. Hiện trạng

### 1.1 Đã có

| Thành phần | Vị trí | Ghi chú |
|---|---|---|
| Soft delete cho channel | `Channel.deletedAt`, `Channel.deletedById` + `channelServices.closeChannel` | Migration `20261213_add_channel_soft_delete` |
| Middleware quyền workspace | `workspace.middlewares.ts` → `checkActiveMembershipValidator`, `workspaceOwnerValidator` | Owner = `ownerId === userId` hoặc member `role = OWNER && status = ACTIVE` |
| Route workspace | `server/src/routes/workspace.routes.ts` | Chưa có route đóng workspace |
| Client workspace API | `client/src/apis/workspace.api.ts` | Chưa có `closeWorkspace` |
| Client settings modal | `WorkspaceSettingsModal.tsx` (mở từ `SidebarWorkSpace`) | Menu "Cài đặt workspace" + tab owner-only |
| Socket workspace | `workspace.events.ts` → `emitWorkspaceMembersUpdated`, `emitWorkspaceCreated` | Có mẫu emit theo member ACTIVE |

### 1.2 Chưa có

- `Workspace.deletedAt` / `deletedById` trong schema + migration.
- Service/controller/route `closeWorkspace`.
- Event socket `workspace_closed` + handler client.
- Nút "Đóng workspace" ở UI.

---

## 2. Quyết định đã chốt

| # | Câu hỏi | Quyết định |
|---|---|---|
| D1 | Xóa hẳn hay đánh cờ? | **Soft delete**: `Workspace.deletedAt`, `Workspace.deletedById`. Không cascade, không mất tin nhắn / file / invite. |
| D2 | Ai được đóng? | **Chỉ OWNER workspace** (giống channel chỉ OWNER đóng được). MEMBER không có chức năng này. |
| D3 | Channel bên trong? | **Đóng toàn bộ channel active** của workspace trong cùng transaction (`Channel.deletedAt`). Bắt buộc vì mọi query channel chỉ lọc `channel.deletedAt`, không kiểm tra workspace cha. |
| D4 | Khôi phục? | **Không cần restore từ UI.** Data vẫn còn trong DB để xử lý tay nếu cần. |
| D5 | `WorkspaceMember`? | **Giữ nguyên row**, không chạy `syncWorkspaceMember` (quyền đã bị chặn bởi `workspace.deletedAt`; đổi sang `LEFT` sẽ sai nghĩa). |
| D6 | Xác nhận UI? | Modal bắt **nhập đúng tên workspace** trước khi bấm đóng (giống xóa kênh). |
| D7 | Sau khi đóng, UI đi đâu? | Đóng modal → **điều hướng về trang danh sách workspace**. Các tab khác nhận socket → invalidate và `Workspace.tsx` hiện 404/403. |
| D8 | Redis? | Dọn cho từng channel: `invalidateUnread`, `removeActiveChannel`, `invalidateChannelMembers`, `invalidateChannelPermissionContext` (+ cache `channel:{id}:workspace` tự hết hạn). |

---

## 3. Luồng dữ liệu

```mermaid
flowchart LR
  UI[WorkspaceSettingsModal] -->|"closeWorkspace(workspaceId)"| API[workspaceAPI]
  API -->|"DELETE /workspaces/:workspaceId"| Server
  Server -->|"owner check + đánh cờ workspace/channel"| DB[(Postgres)]
  Server -->|"dọn Redis per channel"| Redis[(Redis)]
  Server -->|"workspace_closed (user room)"| Others[Member ACTIVE còn online]
  Others -->|"invalidate + reset store"| Client
```

---

## 4. Danh sách phase

| Phase | File | Nội dung |
|---|---|---|
| 1 | [01-server-api.md](./01-server-api.md) | Schema + migration, `closeWorkspace`, controller, route `DELETE /workspaces/:workspaceId`, lọc `deletedAt` toàn hệ thống |
| 2 | [02-server-socket.md](./02-server-socket.md) | Event `workspace_closed` phát cho member ACTIVE |
| 3 | [03-client-api-socket.md](./03-client-api-socket.md) | `workspaceAPI.closeWorkspace`, payload type, handler trong `useSocketChannel` |
| 4 | [04-client-ui.md](./04-client-ui.md) | Nút "Đóng workspace" cho owner, modal nhập tên, toast, điều hướng |
| 5 | [05-verify.md](./05-verify.md) | tsc/eslint, test end-to-end, checklist hồi quy |

Phụ thuộc: `1 → 2 → 3 → 4 → 5`.

---

## 5. Rủi ro / lưu ý

- **Dễ sót nhất**: workspace đã đóng vẫn truy cập được nếu quên lọc `deletedAt: null` ở các query đọc (danh sách ở phase 1, mục 5). Đây là lý do phase 1 phải rà hết.
- Channel là chốt chặn thứ 2: dù quên lọc workspace, channel đã đóng sẽ trả 404 ở `channelMemberValidator`.
- Không xóa row `WorkspaceMember`, nên danh sách "yêu cầu tham gia" / invite link của workspace đã đóng cũng phải bị vô hiệu (các query đó phải lọc workspace `deletedAt: null`).
- File attachment vật lý trên R2 vẫn còn (hệ thống chưa có cơ chế unlink) - chấp nhận ở phase này.
