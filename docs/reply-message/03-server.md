# Phase 3 - Server: include tin gốc trong REST response

> Repo: `server`. Phần ghi `replyToId` đã làm ở phase 2 (socket). Phase này bổ sung cho REST: lịch sử tin nhắn, pinned messages, và model response cho đồng bộ shape.

---

## 1. `getMessagesForDM` - `server/src/services/channel.services.ts`

Thêm `replyTo` vào `include` của `message.findMany`:

```ts
include: {
  sender: { /* ... giữ nguyên */ },
  attachments: true,
  pinned: { select: { id: true } },
  reactions: { /* ... giữ nguyên */ },
  // Tin gốc để client render preview; vẫn trả về khi đã thu hồi (deletedAt != null).
  replyTo: {
    select: {
      id: true,
      senderId: true,
      content: true,
      messageType: true,
      deletedAt: true,
      sender: {
        select: { id: true, fullName: true, username: true }
      }
    }
  }
}
```

- Không lọc `deletedAt: null` ở `replyTo` — nếu lọc thì tin gốc thu hồi sẽ thành `null` và mất tín hiệu "đã bị xóa".
- `replyToId` của chính message vẫn trả ra như cũ (đã có trong model `Message`).

## 2. Chuẩn hoá shape ở `messages.map(...)`

Hiện map chỉ xử lý `sender.nickname` và `reactions`. Bổ sung convert BigInt:

```ts
const messagesWithNicknames = messages.map((message) => {
  const sender = message.sender
  const nickname = sender.channelNicknames[0]?.nickname
  const replyTo = message.replyTo

  return {
    ...message,
    isPinned: message.pinned !== null,
    pinned: undefined,
    reactions: groupReactionRows(message.reactions, currentUserId),
    sender: {
      ...sender,
      nickname: nickname ?? null,
      channelNicknames: undefined
    },
    replyTo: replyTo
      ? {
          ...replyTo,
          id: replyTo.id.toString(),
          senderId: replyTo.senderId.toString(),
          deletedAt: replyTo.deletedAt?.toISOString() ?? null,
          sender: { ...replyTo.sender, id: replyTo.sender.id.toString() }
        }
      : null
  }
})
```

> Controller trả `messages as any` nên shape client nhận chính là kết quả map này. Lưu ý `BigInt.prototype.toJSON` ở `index.ts` chỉ áp dụng khi JSON.stringify — map tay giúp đảm bảo type string khớp với type client.

## 3. `getPinnedMessages`

Không đổi: pinned list chỉ cần `replyToId` (đã có sẵn), không trả thêm `replyTo` vì panel ghim không render preview tin gốc.

## 4. Model response: `server/src/models/responses/message.response.ts`

```ts
export interface ReplyMessagePreview {
  id: string
  senderId: string
  content: string | null
  messageType: string
  deletedAt: string | null
  sender: {
    id: string
    fullName: string | null
    username: string | null
  }
}

export interface Message {
  // ... field hiện tại
  replyToId: string | null
  replyTo: ReplyMessagePreview | null
}
```

> `replyToId` hiện khai báo `string` (không nullable) trong model dù DB cho phép null — sửa thành `string | null` cho đúng.

## 5. Không cần đổi

- `recallMessage`: soft delete đã đúng; `replyToId` của tin reply không bị SetNull. Không cần thêm bước xử lý.
- Search / attachments / unread: không render preview, bỏ qua.
- `editMessage`: không cho sửa tin đã thu hồi → preview của tin reply tới nó vẫn là "đã bị xóa" sau khi thu hồi. Nếu tin gốc bị **sửa**, client chỉ cần refetch (không có realtime cho preview); chấp nhận độ trễ.

## 6. Definition of done

- [x] `GET /channels/:channelId/messages` trả `replyTo` cho tin reply, `null` cho tin thường.
- [x] `replyTo` của tin gốc đã thu hồi có `content: null`, `deletedAt: <ISO>`, `sender` vẫn có.
- [x] Pinned messages giữ nguyên `replyToId`, không trả thêm `replyTo`.
- [x] `replyToId` khai báo nullable trong model response.
- [x] `tsc --noEmit` (hoặc build) pass, eslint pass.
