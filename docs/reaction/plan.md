# Kế hoạch triển khai Reaction tin nhắn (Plan theo Phase)

> Mục tiêu: thả / gỡ cảm xúc tin nhắn, lưu DB, trả kèm danh sách tin nhắn và đồng bộ realtime qua socket.
> Phạm vi tài liệu: **plan** (chưa implement). Thứ tự phase theo yêu cầu: **API thả → API gỡ → `/messages` trả reaction → socket server**.

---

## 0. Hiện trạng & nền tảng đã có

### 0.1 Những gì đã có sẵn (không cần làm lại)

| Thành phần | Vị trí | Ghi chú |
|---|---|---|
| Bảng `message_reactions` | `server/prisma/schema.prisma` | `@@id([messageId, userId, emojiId])` → 1 user chỉ thả 1 emoji giống hệt 1 lần (idempotent) |
| Bảng `emojis` | `server/prisma/schema.prisma` | `unicode @unique`, `shortcode`, `imageUrl?` |
| Quan hệ `Message.reactions` | `server/prisma/schema.prisma` | Đã có, chỉ chưa được query |
| Middleware channel | `server/src/middlewares/channel.middlewares.ts` | `channelMemberValidator`, `validateParams`, `validate` |
| Mẫu flow tương tự | Pin: `channel.routes.ts` → `channel.controller.ts` → `channel.services.ts` | Copy cấu trúc route/controller/service |
| Mẫu socket theo channel | `emitChannelPinUpdated` trong `server/src/socket/events/channel.events.ts` | Copy cách emit vào room `channel:{id}` |
| Client state local | `client/src/components/Messages/Messages.tsx` | `useState<Record<string, MessageReaction[]>>` — sẽ thay bằng dữ liệu server |

### 0.2 Những gì CHƯA có

- Không có controller / service / route reaction nào ở server.
- `/messages` chưa `include: { reactions }`.
- Chưa có event socket reaction ở cả server và client.
- Client chưa có API reaction, chưa có type `Reaction` khớp server.
- Bảng `emojis` chưa có seed/catalog → cần chiến lược upsert emoji.

### 0.3 Quyết định thiết kế cần chốt trước khi code

| # | Câu hỏi | Đề xuất |
|---|---|---|
| D1 | 1 user được thả nhiều emoji trên 1 tin? | **Có** (schema `@@id(messageId,userId,emojiId)` đã cho phép). Nếu muốn giống Slack (1 emoji/tin) phải sửa schema → ghi rõ nếu đổi. |
| D2 | API nhận `emoji` (ký tự) hay `unified` (codepoint) hay `emojiId`? | Nhận **`unified`** (canonical key client đã có trong `src/types/emoji.type.ts`), server tự upsert `Emoji`. Tránh phụ thuộc id nội bộ. |
| D3 | API path đặt ở đâu? | `POST/DELETE /channels/:channelId/messages/:messageId/reactions` — đồng bộ style pin. |
| D4 | Response của API ghi? | Trả **toàn bộ reaction của message sau khi đổi** (aggregated) → client thay state, không cộng dồn. |
| D5 | Có batching nhiều message 1 request? | Phase 1/2 làm **1 message/lần** cho đơn giản. Client debounce gom ở phase client (giữ hook `ops[]` để mở rộng sau). |

---

## Phase 1 — API thả cảm xúc

> ✅ **Đã implement (server).**
> - `POST /channels/:channelId/messages/:messageId/reactions` → `addReactionController`
> - `channelServices.addReaction` + helper `ensureReactableMessage` / `getAggregatedReactions`
> - `reactionBodySchema` (`unified`, `shortcode?`, `emoji?`) + `unifiedToEmoji` trong `utils/utils.ts`
> - `ReactionGroup` khai báo ở `models/responses/message.response.ts`
>
> Ghi chú implement: bảng `emojis` chỉ lưu `unicode` → ký tự emoji được dựng lại từ codepoint
> (`unifiedToEmoji`). `reactedByMe` tính theo user đang request.

**Mục tiêu:** `POST /channels/:channelId/messages/:messageId/reactions` lưu 1 reaction và trả về trạng thái mới.

### 1.1 Schema validate

Trong `server/src/models/schemas/user.schemas.ts`:

```ts
export const reactionBodySchema = z.object({
  unified: z.string().min(1, 'Emoji không được để trống'),
  shortcode: z.string().optional(),
  emoji: z.string().optional(),
})
```

Reuse `channelIdAndMessageIdParamSchema` (đã có) cho params.

### 1.2 Service

`channel.services.ts` (hoặc tách `reaction.services.ts` nếu muốn gọn):

```ts
async addReaction(channelId: bigint, messageId: bigint, userId: bigint, input: ReactionInput)
```

Các bước:

1. Tìm message theo `id` + kiểm tra `channelId` khớp, `deletedAt === null`, `messageType !== CONFIG`.
   - Không tồn tại / sai channel → 404 `Tin nhắn không tồn tại trong channel này`
   - Đã xoá → 400 `Không thể thả cảm xúc tin nhắn đã bị xoá`
   - CONFIG → 400 `Không thể thả cảm xúc tin nhắn hệ thống`
2. `upsert` emoji theo `unicode`:

```ts
const emoji = await prisma.emoji.upsert({
  where: { unicode: input.unified },
  create: { unicode: input.unified, shortcode: input.shortcode ?? input.unified },
  update: {},
})
```

3. `upsert` reaction theo composite key `{ messageId_userId_emojiId }` → thả trùng không lỗi P2002.
4. Trả về danh sách reaction aggregated của message (xem 1.4).

### 1.3 Controller + Route

```ts
// channel.controller.ts
export const addReactionController = async (req, res) => {
  const { channelId, messageId } = req.params
  const { user_id } = req.decode_authorization
  const payload = req.body
  const reactions = await channelServices.addReaction(BigInt(channelId), BigInt(messageId), BigInt(user_id), payload)
  res.status(201).json({ message: 'Thả cảm xúc thành công', data: { messageId, reactions } })
}
```

Route (đặt cạnh các route pin trong `channel.routes.ts`):

```ts
router.post(
  '/:channelId/messages/:messageId/reactions',
  accessTokenValidator,
  validateParams(channelIdAndMessageIdParamSchema),
  channelMemberValidator,
  validate(reactionBodySchema),
  asyncHandler(addReactionController)
)
```

### 1.4 Shape response dùng chung (chốt ở phase này)

```ts
type ReactionGroup = {
  emoji: string          // ký tự để render
  unified: string        // key canonical
  shortcode: string
  count: number
  userIds: string[]      // ai đã thả
  reactedByMe: boolean   // tính theo user đang request
}
```

`reactedByMe` phải được tính ở server theo `user_id` của request. Với payload socket thì có thêm `actorId` để client bỏ qua echo.

### 1.5 Acceptance

- [ ] Thả lần 1 → 201, count = 1.
- [ ] Thả lại cùng emoji → 201, count vẫn = 1 (không nhân đôi).
- [ ] Thả emoji khác trên cùng tin → 2 group.
- [ ] Tin của channel khác → 404.
- [ ] Không phải member → 403.
- [ ] `emoji` mới chưa có trong bảng `emojis` → tự tạo.

---

## Phase 2 — API gỡ cảm xúc

> ✅ **Đã implement (server).**
> - `DELETE /channels/:channelId/messages/:messageId/reactions?unified=...` → `removeReactionController`
> - `channelServices.removeReaction` (dùng lại `ensureReactableMessage` + `getAggregatedReactions`)
> - `reactionQuerySchema` trong `models/schemas/user.schemas.ts`
>
> Ghi chú implement: gỡ emoji chưa tồn tại / chưa thả → trả 200 với danh sách hiện tại
> (idempotent, không throw). Luôn filter `userId = caller` nên không thể gỡ của người khác.

**Mục tiêu:** `DELETE /channels/:channelId/messages/:messageId/reactions` xoá reaction và trả về trạng thái mới.

### 2.1 Lựa chọn cách truyền emoji khi DELETE

| Cách | Ví dụ | Ghi chú |
|---|---|---|
| **Query string** (đề xuất) | `?unified=1f44d` | Đơn giản, dễ log, không body trong DELETE |
| Body | `{ unified }` | Một số proxy bỏ body của DELETE |

→ Chốt: **query `unified`**, validate bằng `z.object({ unified: z.string().min(1) })`.

### 2.2 Service

```ts
async removeReaction(channelId: bigint, messageId: bigint, userId: bigint, unified: string)
```

1. Kiểm tra message tồn tại + thuộc channel (giống 1.2, có thể tách hàm `ensureReactableMessage`).
2. Tìm emoji theo `unicode`. Không có → 404 `Emoji không tồn tại` (hoặc trả danh sách hiện tại, không throw).
3. `deleteMany({ where: { messageId, userId, emojiId } })`.
4. Trả aggregated reactions.

### 2.3 Controller + Route

```ts
router.delete(
  '/:channelId/messages/:messageId/reactions',
  accessTokenValidator,
  validateParams(channelIdAndMessageIdParamSchema),
  validateQuery(reactionQuerySchema),
  channelMemberValidator,
  asyncHandler(removeReactionController)
)
```

### 2.4 Acceptance

- [ ] Gỡ emoji mình đã thả → 200, count giảm, group biến mất khi count = 0.
- [ ] Gỡ emoji mình CHƯA thả → 200 (idempotent) hoặc 404 theo quyết định; **không** xoá reaction của người khác.
- [ ] Không thể gỡ reaction của user khác → luôn filter `userId = caller`.

---

## Phase 3 — `/messages` trả kèm reaction

> ✅ **Đã implement.**
> - `getMessagesForDM` nhận thêm `currentUserId`, `include.reactions` và map qua `groupReactionRows`
> - ~~`getPinnedMessages` trả `reactions`~~ → **đã gỡ theo yêu cầu**: API pins không trả reaction
> - `handleSendMessage` / `handleSendGif` (`socket/utils.ts`) emit `reactions: []` cho tin mới
> - `models/responses/message.response.ts`: `Message.reactions?: ReactionGroup[]`
> - Client: `MessageReaction` chuyển về `client/src/types/message.type.ts`,
>   `MessageItem.tsx` re-export lại để chỗ import cũ không vỡ
>
> Ghi chú implement: hàm gộp `groupReactionRows` được tách ra ở module-level trong
> `channel.services.ts` để dùng chung cho API thả/gỡ, API messages và API pins.

**Mục tiêu:** `GET /channels/:channelId/messages` trả `reactions` cho từng message.

### 3.1 Service `getMessagesForDM`

Trong `server/src/services/channel.services.ts` (block `include` hiện có `attachments`, `pinned`):

```ts
reactions: {
  include: {
    emoji: { select: { unicode: true, shortcode: true } },
    user: { select: { id: true } },
  },
},
```

Sau đó map về shape `ReactionGroup[]` giống Phase 1.4 (group theo `emojiId`, đếm, set `reactedByMe` theo `currentUserId`).

> Lưu ý: cần truyền `currentUserId` vào `getMessagesForDM` (hiện chỉ nhận `channelId, limit, page`) → cập nhật signature + controller.

### 3.2 Tránh N+1 và payload phình

- `include` 2 quan hệ trong 1 query là đủ, Prisma sinh 1–2 query phụ, không N+1.
- Nếu channel đông người, `userIds` có thể dài → cân nhắc chỉ trả `userIds` khi số lượng < ngưỡng, hoặc luôn trả vì tooltip cần.
- Giữ `reactions` cho tin CONFIG = rỗng (hoặc bỏ qua).

### 3.3 Đồng bộ các API khác trả Message

| API | Vị trí | Có trả reaction? |
|---|---|---|
| `GET /channels/:id/messages` | `getMessagesForDM` | **Có** (phase này) |
| `GET /channels/:id/pins` | `getPinnedMessages` | Nên có để UI pin hiển thị đồng nhất (phase này hoặc phase sau) |
| `POST /pins` response | `pinMessageController` | Nên có để không lệch shape |
| `receive_message` socket | `server/src/socket/utils.ts` | Tin mới luôn có mảng rỗng → client không crash |

### 3.4 Client type

`client/src/types/message.type.ts`:

```ts
export type MessageReaction = {
  emoji: string
  unified: string
  shortcode: string
  count: number
  userIds: string[]
  reactedByMe: boolean
}
```

`Message.reactions: MessageReaction[]`.

> Hiện `MessageReaction` đang khai báo local trong `MessageItem.tsx` → chuyển sang type dùng chung, tránh 2 định nghĩa lệch nhau.

### 3.5 Acceptance

- [ ] Mở channel → tin nhắn có reaction đúng count/thứ tự.
- [ ] `reactedByMe` đúng theo user đăng nhập.
- [ ] Tin không có reaction → `[]` chứ không `undefined`.
- [ ] Payload không tăng bất thường (đo trước/sau 1 channel nhiều tin).

---

## Phase 4 — Socket realtime (server)

> ✅ **Đã implement (server + client).**
> - Server: `emitMessageReactionUpdated` + `MessageReactionUpdatedPayload` trong
>   `socket/events/channel.events.ts`; gọi trong `addReactionController` / `removeReactionController`.
> - Client: `MESSAGE_REACTION_UPDATED` + payload type trong `Hooks/events.ts`;
>   option `onReactionUpdated` trong `useChannelSocket`; `ChannelChat` / `DirectChat`
>   thay `msg.reactions` bằng payload và **bỏ qua** event có `actorId === mình`.

**Mục tiêu:** mọi client đang mở channel thấy reaction thay đổi ngay khi có người thả/gỡ.

### 4.1 Event

Tên: `message_reaction_updated` (metadata của message, **không dùng `receive_message`** để tránh unread/preview/notification).

Payload:

```ts
export interface MessageReactionUpdatedPayload {
  channelId: string
  messageId: string
  actorId: string        // user vừa thao tác → client bỏ qua echo của chính mình
  reactions: ReactionGroup[]
}
```

### 4.2 Helper emit

Đặt trong `server/src/socket/events/channel.events.ts`, copy mẫu `emitChannelPinUpdated` (dùng room `channel:{id}` vì chỉ người đang mở channel cần biết):

```ts
export const emitMessageReactionUpdated = (channelId: bigint, payload: MessageReactionUpdatedPayload): void => {
  const io = getIO()
  if (!io) return
  io.to(Socket_Room.channel(channelId.toString())).emit('message_reaction_updated', payload)
}
```

### 4.3 Gọi emit trong controller

Ngay sau khi service trả aggregated reactions, ở cả add và remove:

```ts
emitMessageReactionUpdated(BigInt(channelId), {
  channelId, messageId, actorId: user_id, reactions,
})
```

### 4.4 Đăng ký type

- `server/src/socket/*.ts`: thêm vào interface `ServerToClientEvents` (nếu có khai báo tập trung).
- `client/src/Hooks/events.ts`: thêm `MESSAGE_REACTION_UPDATED: 'message_reaction_updated'` vào `SOCKET_LISTEN_EVENT` + payload type.

### 4.5 Client nghe

Trong `useChannelSocket` (`client/src/Hooks/local/useChannelSocket.ts`) thêm option `onReactionUpdated` giống `onPinUpdated`:

```ts
const handleReactionUpdated = (payload: MessageReactionUpdatedPayload) => {
  onReactionUpdatedRef.current?.(payload)
}
socket.on(SOCKET_LISTEN_EVENT.MESSAGE_REACTION_UPDATED, handleReactionUpdated)
// cleanup: socket.off(...)
```

Tại `Messages.tsx` / `ChannelChat.tsx`:

```ts
if (payload.actorId === user?.id) return // đã optimistic
setReactions(prev => ({ ...prev, [payload.messageId]: payload.reactions }))
```

### 4.6 Tại sao không dùng queue như unread

- Unread là **counter dẫn xuất** → cần Redis Hash + BullMQ + reconcile.
- Reaction là **state quan hệ** (`messageId, userId, emojiId`) → DB là chân lý, 1 event là đủ.
- Reaction cần độ trễ thấp; queue delayed sẽ làm reaction "biến mất" tạm thời.

### 4.7 Acceptance

- [ ] 2 tab cùng user, 1 tab thả → tab kia cập nhật.
- [ ] User khác thả → thấy ngay, không reload.
- [ ] Rời channel (leave room) → không còn nhận event.
- [ ] Thả liên tục nhiều tin → không rung UI, không double-count.

---

## Phase 5 (tuỳ chọn) — Client: optimistic + debounce

> ✅ **Đã implement.**
> - Hook mới `client/src/Hooks/local/useMessageReactions.ts`:
>   optimistic + debounce 400ms + pending map giữ **trạng thái cuối** theo `messageId:unified`.
> - State reaction nằm ngay trong `messages[].reactions` (không còn map `reactions` riêng
>   trong `Messages.tsx`) → API messages, socket và optimistic ghi vào cùng 1 chỗ.
> - `Messages` nhận thêm prop `setMessages`; `MessageActions.onReact` đổi sang nhận `EmojiType`
>   (dùng `toEmojiType`), nút emoji nhanh đã bật lại `onClick`.
> - Gửi pending **tuần tự** để response không về lệch thứ tự; response cũ bị bỏ nếu đã có op mới hơn
>   trên cùng tin; đổi channel thì xoá pending.

**Mục tiêu:** mượt khi bấm nhiều, giảm request, không double-count.

1. `pending: Map<`${messageId}:${unified}`, 'add' | 'remove'>` — chỉ giữ trạng thái **cuối cùng**.
2. Optimistic cập nhật `reactions` local ngay.
3. Debounce ~400ms → flush từng op (hoặc batch nếu server hỗ trợ `ops[]` sau này).
4. Response HTTP → **thay** state bằng đáp án server (không cộng dồn).
5. Socket event cùng message → nếu `actorId === mình` bỏ qua; ngược lại thay bằng payload.

Dọn dẹp: state `reactions` keyed theo messageId cần được reset khi đổi channel (giống cách `useScrollMessage` reset `messages`).

---

## Thứ tự triển khai & phụ thuộc

```
Phase 1 (add API) ──► Phase 2 (remove API) ──► Phase 3 (/messages include)
                                                     │
                                                     ▼
                                              Phase 4 (socket server + client)
                                                     │
                                                     ▼
                                              Phase 5 (optimistic/debounce - tuỳ chọn)
```

- Phase 1 và 2 dùng chung helper `ensureReactableMessage` + `getAggregatedReactions` → nên viết helper ở phase 1.
- Phase 3 phụ thuộc shape `ReactionGroup` chốt ở 1.4 → không đổi shape giữa chừng.
- Phase 4 phụ thuộc cả API lẫn shape messages.

---

## Checklist chung trước khi merge

- [ ] Không thả reaction lên tin đã xoá / CONFIG.
- [ ] Không rò rỉ reaction của channel khác (luôn check `message.channelId === channelId`).
- [ ] Composite key chặn trùng, không có lỗi P2002 lọt ra response.
- [ ] Client và server dùng chung 1 shape `ReactionGroup` (mirror type).
- [ ] Event socket không đi qua `receive_message` (không tăng unread, không tạo notification).
- [ ] Có test cho: add trùng, remove của người khác, reaction trên tin channel khác, socket 2 tab.
