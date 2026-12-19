# Phase 3 - Client: API + socket

> Kết quả mong đợi: client gọi được `DELETE /workspaces/:workspaceId` qua `workspaceAPI.closeWorkspace`, khai báo payload `workspace_closed` và xử lý event trong `useSocketChannel` để đồng bộ cache / store.

---

## 1. API

`client/src/apis/workspace.api.ts`:

```ts
/** Đóng workspace (soft delete) - chỉ OWNER workspace. */
closeWorkspace: (workspaceId: string) => {
  return Http.delete<
    SuccessResponse<{
      workspaceId: string;
      workspaceName: string | null;
      deletedById: string;
      closedChannelIds: string[];
    }>
  >(`/workspaces/${workspaceId}`);
},
```

## 2. Event types

`client/src/types/workspace.type.ts` - thêm `deletedAt` vào `WorkspaceType`:

```ts
export type WorkspaceType = {
  // ...
  deletedAt: string | null;
};
```

`client/src/Hooks/events.ts`:

```ts
/**
 * Payload của `workspace_closed`.
 *
 * Server emit cho mọi member ACTIVE khi owner đóng workspace (soft delete).
 */
export type WorkspaceClosedPayload = {
  workspaceId: string;
  workspaceName: string | null;
  closedById: string;
  closedByName: string;
};
```

Thêm vào map event (`264-285`) và enum `SOCKET_LISTEN_EVENT` (`347-349`):

```ts
workspace_closed: WorkspaceClosedPayload;
// ...
WORKSPACE_CLOSED: 'workspace_closed',
```

## 3. Handler trong `useSocketChannel`

`client/src/Hooks/global/useSocketChannel.ts`, đặt cạnh `handleWorkspaceCreated` (~403):

```ts
/**
 * 16. `workspace_closed` - owner vừa đóng workspace.
 *
 * - Đang mở workspace đó → reset store, Workspace.tsx tự hiện màn 404 khi refetch.
 * - Invalidate danh sách workspace + unread để sidebar cập nhật.
 */
const handleWorkspaceClosed = (payload: WorkspaceClosedPayload) => {
  if (payload.workspaceId === useChannelStore.getState().workSpaceId) {
    useChannelStore.getState().reset();
  }

  queryClient.invalidateQueries({ queryKey: ["workspaceList", accessToken] });
  queryClient.invalidateQueries({ queryKey: ["workspace", payload.workspaceId] });
  queryClient.invalidateQueries({ queryKey: ["unreadChannel", accessToken] });

  if (payload.closedById !== currentUserId) {
    notification.warning({
      message: `Workspace "${payload.workspaceName ?? "không tên"}" đã bị đóng`,
      description: `${payload.closedByName} đã đóng workspace`,
      placement: "topRight",
      duration: 5,
    });
  }
};
```

Đăng ký / huỷ đăng ký:

```ts
socket.on(SOCKET_LISTEN_EVENT.WORKSPACE_CLOSED, handleWorkspaceClosed);
// cleanup:
socket.off(SOCKET_LISTEN_EVENT.WORKSPACE_CLOSED, handleWorkspaceClosed);
```

> Bỏ toast với chính người vừa bấm (owner) - họ đã thấy toast từ mutation ở phase 4.

## 4. Lưu ý về `Workspace.tsx`

`Workspace.tsx` đã có `classifyWorkspaceError` xử lý 403/404/unknown cho `workspaceAPI.getWorkspaceById`. Sau khi workspace đóng, refetch sẽ trả **404** (middleware `checkActiveMembershipValidator` chặn) → hiện `WorkspaceNotFound`. Không cần sửa component này, chỉ cần đảm bảo cache `["workspace", id]` bị invalidate.

## 5. Definition of done

- [ ] `workspaceAPI.closeWorkspace` gọi đúng route, type response khớp server.
- [ ] `WorkspaceClosedPayload` + `SOCKET_LISTEN_EVENT.WORKSPACE_CLOSED` khai báo đầy đủ.
- [ ] Handler reset store khi đang mở, invalidate 3 cache, có toast cho người không phải actor.
- [ ] Cleanup `socket.off` đầy đủ.
- [ ] `npx tsc --noEmit -p tsconfig.app.json` + eslint pass.
