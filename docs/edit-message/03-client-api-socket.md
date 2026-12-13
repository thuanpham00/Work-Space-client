# Phase 3 - Client: API & socket

> Mục tiêu: client gọi được API edit và lắng nghe `message_edited` qua `useChannelSocket`.

---

## 3.1 API

Trong `client/src/apis/channel.api.ts`, đặt cạnh `recallMessage`:

```ts
/** Chỉnh sửa tin nhắn của chính mình. */
editMessage: (channelId: string, messageId: string, content: string) => {
  return Http.patch<SuccessResponse<{ messageId: string; content: string; updatedAt: string }>>(
    `/channels/${channelId}/messages/${messageId}`,
    { content },
  );
},
```

> `Http` là axios instance nên có sẵn `Http.patch` (không cần thêm wrapper).

## 3.2 Event types

Trong `client/src/Hooks/events.ts`, đặt cạnh `MessageRecalledPayload`:

```ts
/**
 * Payload của `message_edited`.
 *
 * Mirror `MessageEditedPayload` bên server.
 */
export interface MessageEditedPayload {
  channelId: string;
  messageId: string;
  content: string;
  updatedAt: string;
  senderId: string;
}
```

Thêm vào `ServerToClientEvents`:

```ts
message_edited: MessageEditedPayload;
```

Thêm vào `SOCKET_LISTEN_EVENT`:

```ts
MESSAGE_EDITED: "message_edited",
```

## 3.3 Hook socket

Trong `client/src/Hooks/local/useChannelSocket.ts`:

1. Thêm option:

```ts
interface UseChannelSocketOptions {
  // ...
  onMessageEdited?: (payload: MessageEditedPayload) => void;
}
```

2. Destructure `onMessageEdited`, tạo `onMessageEditedRef` và sync trong `useEffect` (theo đúng pattern các callback khác).

3. Trong `useEffect` chính:

```ts
const handleMessageEdited = (payload: MessageEditedPayload) => {
  onMessageEditedRef.current?.(payload);
};

socket.on(SOCKET_LISTEN_EVENT.MESSAGE_EDITED, handleMessageEdited);
// cleanup
socket.off(SOCKET_LISTEN_EVENT.MESSAGE_EDITED, handleMessageEdited);
```

## Checklist

- [x] `channelApi.editMessage`
- [x] `MessageEditedPayload` + `message_edited` trong `ServerToClientEvents`
- [x] `MESSAGE_EDITED` trong `SOCKET_LISTEN_EVENT`
- [x] `onMessageEdited` trong `useChannelSocket` (option, ref, listener, cleanup)
