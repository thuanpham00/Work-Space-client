# Trả lời tin nhắn (reply-message)

> Mục tiêu: bấm "Trả lời" ở một tin nhắn → composer hiện thanh ngữ cảnh → gửi tin mới có `replyToId` → mọi client render preview tin gốc phía trên nội dung. Tin gốc bị thu hồi vẫn hiện "Tin nhắn gốc đã bị xóa".

Không đổi schema: `Message.replyToId` / `replyTo` / `replies` đã có sẵn trong Prisma.

---

## 1. Quy tắc nghiệp vụ

- Reply **một cấp** (kiểu Discord): B trả lời A thì preview hiện A; nếu C trả lời B thì preview hiện B (không đệ quy tiếp).
- Tin gốc bị thu hồi (soft delete) → preview hiện "Tin nhắn gốc đã bị xóa", không lộ nội dung (server đã set `content = null`).
- Không reply được tin hệ thống (`CONFIG`), tin đã thu hồi, tin khác kênh.
- Khi gửi thành công → xoá trạng thái reply; Esc hoặc nút X cũng xoá.
- Nếu tin đang được reply bị thu hồi trong lúc đang soạn → tự xoá reply target.

## 2. Hiện trạng (trước khi làm)

### Client

- Nút Trả lời đã có trong `MessageActions` (`onReply`), nhưng `Messages.tsx` chỉ có TODO:

```ts
const handleReply = (_msg: Message) => {
  // TODO: nối vào composer (setReplyTarget).
};
```

- `Composer` chỉ emit `{ channel_id, content, message_type, files }` — không có reply.
- `MessageItem` chưa render preview tin gốc.
- `Message` type đã có `replyToId?: string` nhưng chưa có object `replyTo`.

### Socket

- `SendMessageEmitPayload` chưa có field reply.
- `handleSendMessage` tạo message không set `replyToId`, emit `receive_message` với shape thô của Prisma (`sender`, `attachments`, `reactions: []`).

### Server

- `Message.replyTo` là quan hệ tự thân, `onDelete: SetNull`.
- `getMessagesForDM` **không** `include: { replyTo: ... }` → API chưa trả tin gốc.
- Thu hồi tin nhắn là **soft delete** (`deletedAt`, `content = null`) → `replyToId` không bao giờ bị SetNull do thu hồi.

## 3. Phân phase

| Phase | File | Nội dung | Phụ thuộc |
|---|---|---|---|
| 1 | [01-client-ui.md](./01-client-ui.md) | Type `replyTo`, state reply target, thanh reply ở Composer, preview ở MessageItem | - |
| 2 | [02-socket.md](./02-socket.md) | Payload emit/listen, xử lý realtime khi tin gốc bị thu hồi | 1 |
| 3 | [03-server.md](./03-server.md) | Validate + lưu `replyToId`, include `replyTo` trong response | 2 |
| 4 | [04-verify.md](./04-verify.md) | tsc/eslint + checklist test tay | 1, 2, 3 |

> Thứ tự theo yêu cầu: client → socket → server. Phase 1 chạy được bằng dữ liệu mock, phase 2 chốt contract, phase 3 làm server khớp contract.

## 4. Ngoài phạm vi

- Chuyển tiếp tin nhắn (forward).
- Jump tới tin gốc khi bấm preview (có thể thêm sau bằng `scrollToMessage`).
- Reply trong thread / nhiều cấp.
- Đính kèm ảnh của tin gốc trong preview (chỉ text + tên người gửi).
