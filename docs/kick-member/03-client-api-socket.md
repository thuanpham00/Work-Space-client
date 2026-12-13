# Phase 3 - Client: API + socket

> Kết quả mong đợi: có hàm gọi API kick, có event type và handler socket cập nhật cache/store đúng.

---

## 1. API

`client/src/apis/channel.api.ts`, đặt cạnh `updateMemberRole`:

```ts
kickMember: (channelId: string, userId: string) => {
  return Http.delete<
    SuccessResponse<{
      channelId: string
      channelName: string | null
      workspaceId: string | null
      userId: string
      kickedById: string
    }>
  >(`/channels/${channelId}/members/${userId}`)
},
```

## 2. Types

`client/src/types/channel.type.ts`:

```ts
export type ChannelMemberKickedPayload = ChannelEventBase & {
  type: 'member'
  userId: string
  kickedById: string
  kickedByName: string
}
```

`client/src/Hooks/events.ts`:

```ts
export type ChannelMemberKickedEventPayload = {
  channelId: string
  channelName: string | null
  workspaceId: string | null
  inviteToken: string | null
  type: 'member'
  userId: string
  kickedById: string
  kickedByName: string
}

/** Tái dùng emitChannelMembersUpdated → payload giống channel_updated */
export type ChannelMemberRemovedPayload = ChannelUpdatedPayload
```

## 3. Event constants

`client/src/Hooks/events.ts` → `SOCKET_LISTEN_EVENT`:

```ts
CHANNEL_MEMBER_KICKED: 'channel_member_kicked',
CHANNEL_MEMBER_REMOVED: 'channel_member_removed',
```

## 4. Handler trong `useSocketChannel`

`client/src/Hooks/global/useSocketChannel.ts`:

```ts
// 16. Người bị kick - gửi riêng qua room user:{id}
const handleChannelMemberKicked = async (data: ChannelMemberKickedPayload) => {
  notification.error({
    message: `Bạn đã bị xóa khỏi kênh ${data.channelName ?? 'kênh chat'}`,
    description: `${data.kickedByName} đã xóa bạn khỏi kênh`,
    placement: 'topRight',
    duration: 4,
  })

  const isOpeningKickedChannel = data.channelId === useChannelStore.getState().channelId

  if (isOpeningKickedChannel) {
    useChannelStore.getState().reset()
  }

  await queryClient.invalidateQueries({ queryKey: ['channelDetail', data.channelId, accessToken] })
  await queryClient.invalidateQueries({ queryKey: ['workspaceList', accessToken] })
  await queryClient.invalidateQueries({ queryKey: ['unreadChannel', accessToken] })
  if (data.workspaceId) {
    await queryClient.invalidateQueries({ queryKey: ['workspace', data.workspaceId] })
    await queryClient.invalidateQueries({ queryKey: ['workspaceMembersTree', data.workspaceId] })
  }
  invalidateNotification()
}

// 17. Member còn lại - payload giống channel_updated
const handleChannelMemberRemoved = (data: ChannelMemberRemovedPayload) => {
  queryClient.invalidateQueries({ queryKey: ['channelDetail', data.id, accessToken] })
  if (data.workspaceId) {
    queryClient.invalidateQueries({ queryKey: ['workspace', data.workspaceId] })
    queryClient.invalidateQueries({ queryKey: ['workspaceMembersTree', data.workspaceId] })
  }
}
```

Hai nhánh của `handleChannelMemberKicked`:

| Trạng thái | Hành động |
|---|---|
| Không mở kênh bị kick | Toast + invalidate, không reset |
| Đang mở kênh bị kick | `reset()` + invalidate `["workspace", id]` → `Workspace.tsx` tự chọn kênh còn lại |

> Hết kênh trong workspace: không cần navigate. `syncWorkspaceMember` đưa `WorkspaceMember` về `LEFT`,
> lần refetch `["workspace", id]` nhận 403 → `Workspace.tsx` hiện màn "Bạn không có quyền truy cập".

## 5. Checklist

- [x] `channelApi.kickMember`
- [x] Payload types
- [x] Event constants
- [x] 2 handler + đăng ký/cleanup trong `useSocketChannel`
- [x] `reset()` store khi đang mở channel bị kick
