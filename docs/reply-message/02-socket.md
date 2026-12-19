# Phase 2 - Socket: mang `replyToId` qua emit và đồng bộ realtime

> Repo: `client` (types) + `server` (handler). Kết quả mong đợi: client gửi kèm `reply_to_id`, server nhận và trả lại message có `replyTo`, đồng thời client xử lý được khi tin gốc bị thu hồi.

---

## 1. Contract payload

### 1.1 Client → Server: `send_message`

`client/src/Hooks/events.ts`:

```ts
export interface SendMessageEmitPayload {
  channel_id: string;
  content: string;
  message_type: string;
  files?: any[];
  /** Id tin gốc khi reply (không gửi khi tin thường). */
  reply_to_id?: string;
}
```

`Composer.tsx` emit:

```ts
socket?.emit(SOCKET_CLIENT_EVENT.SEND_MESSAGE, {
  channel_id: channelId,
  content: inputValue,
  message_type: typeMessage,
  files: fileList,
  ...(replyTo ? { reply_to_id: replyTo.id } : {}),
});
```

### 1.2 Server → Client: `receive_message`

Message trả về có thêm field `replyTo` (xem phase 3). Client type `Message` đã được mở rộng ở phase 1.

## 2. Server: `server/src/socket/socket.ts` + `socket/utils.ts`

### 2.1 `socket.ts` - validate trước khi xử lý

Không tin tưởng `reply_to_id` từ client; chỉ chặn sớm ở socket level những case rẻ:

```ts
socket.on('send_message', async (data) => {
  const isMember = await isMemberChannel(userId, Number(data.channel_id))
  if (!isMember) return

  await handleSendMessage(io as Server, { userId, user_id, data })
})
```

Giữ nguyên chỗ này, validate `reply_to_id` sâu hơn ở `handleSendMessage`.

### 2.2 `handleSendMessage` trong `socket/utils.ts`

Trước khi `prisma.message.create`, nếu có `data.reply_to_id`:

```ts
const replyToId = data.reply_to_id ? Number(data.reply_to_id) : null
let replyToMessage: { id: number; channelId: number; deletedAt: Date | null; messageType: MessageType } | null = null

if (replyToId) {
  replyToMessage = await databaseServices.prisma.message.findUnique({
    where: { id: replyToId },
    select: { id: true, channelId: true, deletedAt: true, messageType: true }
  })

  const invalid =
    !replyToMessage ||
    replyToMessage.channelId !== channelId ||
    replyToMessage.deletedAt !== null ||
    replyToMessage.messageType === MessageType.CONFIG

  // Tin gốc không hợp lệ → gửi như tin thường thay vì chặn tin mới.
  if (invalid) replyToMessage = null
}
```

Rồi trong `create`:

```ts
data: {
  channelId,
  senderId: Number(user_id),
  content: data.content,
  messageType: data.message_type,
  replyToId: replyToMessage?.id ?? null,
  createdAt: new Date(),
  updatedAt: new Date()
},
include: {
  sender: true
}
```

> Lưu ý id là `BigInt` trong Prisma: truyền `BigInt(replyToId)` thay vì `Number` khi ghi, tránh lỗi type. Đọc so sánh `channelId` dùng cùng kiểu.

### 2.3 Response emit

Sau khi tạo message, query lại (hoặc dùng `create` với nested include) để trả `replyTo` rút gọn giống REST:

```ts
const replyToPreview = replyToMessage
  ? await databaseServices.prisma.message.findUnique({
      where: { id: replyToMessage.id },
      select: {
        id: true,
        senderId: true,
        content: true,
        messageType: true,
        deletedAt: true,
        sender: { select: { id: true, fullName: true, username: true } }
      }
    })
  : null
```

Gắn vào `response`:

```ts
const response = {
  ...res,
  attachments,
  reactions: [],
  replyTo: replyToPreview
    ? {
        ...replyToPreview,
        id: replyToPreview.id.toString(),
        senderId: replyToPreview.senderId.toString(),
        deletedAt: replyToPreview.deletedAt?.toISOString() ?? null,
        sender: { ...replyToPreview.sender, id: replyToPreview.sender.id.toString() }
      }
    : null
}
```

> `res` hiện spread thẳng Prisma object (`BigInt` được `BigInt.prototype.toJSON` serialize thành string ở `index.ts`), nên preview cũng phải chuyển BigInt → string cho đồng nhất với REST (`getMessagesForDM` map thủ công ở controller).

## 3. Client: realtime

### 3.1 `handleMessageRecalled` - tin gốc bị thu hồi

Tin gốc có thể đang được:
1. hiển thị như tin thường → hiện bị filter khỏi list (giữ nguyên hành vi hiện tại).
2. dùng làm `replyTo` của tin khác → các preview đang trỏ tới nó phải đổi thành "Tin nhắn gốc đã bị xóa".
3. đang là `replyTarget` trong Composer → phải huỷ.

Trong `ChannelChat.tsx` và `DirectChat.tsx`:

```ts
onMessageRecalled: (payload) => {
  setMessages((prev) =>
    prev
      .filter((msg) => msg.id !== payload.messageId)
      .map((msg) =>
        msg.replyTo?.id === payload.messageId
          ? { ...msg, replyTo: { ...msg.replyTo, content: null, deletedAt: new Date().toISOString() } }
          : msg,
      ),
  );
  setReplyTarget((current) => (current?.id === payload.messageId ? null : current));
},
```

> Không xoá tin reply khi tin gốc bị xoá. Chỉ xoá tin gốc khỏi list.

### 3.2 Refetch sau khi mở lại kênh

`getMessagesForDM` lọc `deletedAt: null` cho tin chính, nhưng `replyTo` include vẫn trả về tin đã thu hồi (kèm `deletedAt`) → reload vẫn hiển thị đúng "Tin nhắn gốc đã bị xóa", không cần logic đặc biệt.

### 3.3 `receive_message_global` (DM preview sidebar)

`LastMessageType` có `replyToId: string` nhưng không có `replyTo`. Không cần đổi cho phase này; sidebar chỉ hiện snippet. Nếu muốn hiện "đã trả lời ..." ở sidebar thì làm sau (ngoài phạm vi).

## 4. Definition of done

- [x] `SendMessageEmitPayload` có `reply_to_id?`.
- [x] Composer gửi kèm `reply_to_id` khi đang reply, không gửi khi không.
- [x] Server bỏ qua `reply_to_id` không hợp lệ (khác kênh, không tồn tại, đã thu hồi, CONFIG) và vẫn gửi tin bình thường.
- [x] `receive_message` trả `replyTo` (hoặc `null`), id đều là string.
- [x] Khi tin gốc bị thu hồi realtime: preview của các tin reply đổi sang "Tin nhắn gốc đã bị xóa", reply target ở Composer bị huỷ.
- [x] tsc pass 2 repo, eslint pass.
