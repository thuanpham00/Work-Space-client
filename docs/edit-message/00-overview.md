# Edit message - Tổng quan & chia phase

> Mục tiêu: cho phép người gửi chỉnh sửa nội dung tin nhắn của mình, lưu DB, cập nhật ngay trên UI và đồng bộ realtime qua socket.
> Phạm vi tài liệu: **plan** (chưa implement). Thứ tự phase: **server (schema/service/socket/route) → client API/socket → client UI (lift state) → verify**.

---

## 0. Hiện trạng & nền tảng đã có

### 0.1 Những gì đã có sẵn (không cần làm lại)

| Thành phần | Vị trí | Ghi chú |
|---|---|---|
| Cột `content` + `updatedAt` | `server/prisma/schema.prisma` (`Message`) | `updatedAt @updatedAt` tự cập nhật khi update |
| Mẫu flow tương tự | `recallMessage`: route → controller → service | Copy cấu trúc `DELETE /:channelId/messages/:messageId` |
| Mẫu socket theo channel | `emitMessageRecalled` trong `server/src/socket/events/channel.events.ts` | Copy cách emit vào room `channel:{id}` |
| Client socket hook | `client/src/Hooks/local/useChannelSocket.ts` | Đã có `onMessageRecalled`, `onReactionUpdated`... |
| Event constants | `client/src/Hooks/events.ts` | `ServerToClientEvents`, `SOCKET_LISTEN_EVENT` |
| Menu UI | `client/src/components/Messages/MessageActions.tsx` | Đã có item `edit` (`onEdit`) cho tin của mình |
| Props chain | `MessageItem.tsx` → `Messages.tsx` | `onEdit` đã đi tới `Messages.handleEdit` (đang TODO) |
| Composer | `client/src/components/Composer/Composer.tsx` | Render bên trong `<Messages>` dưới dạng `children` |

### 0.2 Những gì CHƯA có

- Server chưa có controller / service / route edit.
- Chưa có event socket `message_edited` ở cả server và client.
- Client chưa có API `editMessage`.
- `Messages.handleEdit` đang là TODO; `Composer` chưa biết đang sửa tin nào.

### 0.3 Quyết định thiết kế

| # | Câu hỏi | Quyết định |
|---|---|---|
| D1 | Ai được sửa? | Chỉ **sender** của tin (giống recall) → 403 nếu khác. |
| D2 | Sửa tin đã thu hồi / tin hệ thống? | Không. `deletedAt !== null` → 400; `MessageType.CONFIG` → 400. |
| D3 | Giao thức ghi? | **REST `PATCH`** rồi server broadcast socket (giống recall/reaction), không emit qua socket từ client. |
| D4 | Nội dung giới hạn? | `content` trim, `min(1)`, `max(4000)`. |
| D5 | State editing nằm đâu? | **Lift state** ở `ChannelChat` / `DirectChat` (`editingMessage: Message | null`), truyền xuống `Messages` và `Composer`. |

### 0.4 Luồng dữ liệu

```mermaid
flowchart LR
  MessageActions -->|"onEdit(msg)"| MessageItem
  MessageItem -->|"onEdit(msg)"| Messages
  Messages -->|"onEdit(msg)"| ChannelChat
  ChannelChat -->|"editingMessage"| Composer
  Composer -->|"onSubmitEdit(content)"| ChannelChat
  ChannelChat -->|"PATCH /channels/:id/messages/:mid"| Server
  Server -->|"message_edited"| SocketRoom
  SocketRoom --> ChannelChat
```

---

## Danh sách phase

| Phase | File | Nội dung |
|---|---|---|
| 1 | [01-server-api.md](./01-server-api.md) | Schema validate, service `editMessage`, controller, route `PATCH` |
| 2 | [02-server-socket.md](./02-server-socket.md) | Payload + `emitMessageEdited` bắn room channel |
| 3 | [03-client-api-socket.md](./03-client-api-socket.md) | `channelApi.editMessage`, event types, `useChannelSocket` |
| 4 | [04-client-ui.md](./04-client-ui.md) | Lift state ở chat pages, `Messages` prop, `Composer` edit mode |
| 5 | [05-verify.md](./05-verify.md) | tsc/eslint, test end-to-end, checklist |

Thứ tự phụ thuộc: `1 → 2 → 3 → 4 → 5`. Phase 1-2 làm xong server mới nên bắt đầu client.
