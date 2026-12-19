# Phase 1 - Client UI: chọn reply, thanh reply, preview tin gốc

> Repo: `client`. Kết quả mong đợi: bấm "Trả lời" ở MessageActions → Composer hiện thanh "Đang trả lời ..." với nút X/Esc → MessageItem render preview tin gốc phía trên nội dung. Phase này chưa gửi reply lên server (phase 2-3), có thể test bằng state local / mock.

---

## 1. Type

### 1.1 `src/types/message.type.ts`

```ts
/** Bản rút gọn của tin gốc đính kèm vào tin reply. */
export type ReplyMessagePreview = {
  id: string;
  senderId: string;
  content: string | null;
  messageType: string;
  deletedAt: string | null;
  sender: {
    id: string;
    fullName: string | null;
    username: string | null;
  };
};

export type Message = {
  // ... field hiện tại
  replyToId?: string;
  /** Tin gốc (null nếu không phải reply hoặc tin gốc đã bị xoá cứng). */
  replyTo?: ReplyMessagePreview | null;
};
```

> `content` cho phép `null` vì tin thu hồi bị set `content = null` ở server.

## 2. Nâng state reply lên ChannelChat / DirectChat

`Messages` và `Composer` là 2 sibling (Composer nằm trong `children` của Messages), nên state reply phải nằm ở trang cha — cùng pattern với `editingMessage` hiện tại.

### 2.1 `src/pages/Workspace/components/ChannelChat/ChannelChat.tsx`

```tsx
/** Tin nhắn đang được trả lời - nguồn dữ liệu duy nhất cho Messages + Composer. */
const [replyTarget, setReplyTarget] = useState<Message | null>(null);
```

- Truyền `onReply={setReplyTarget}` xuống `Messages`.
- Truyền `replyTo={replyTarget}` + `onCancelReply={() => setReplyTarget(null)}` xuống `Composer`.
- Khi chuyển kênh (`[channelId]` effect) → `setReplyTarget(null)` (giống `setEditingMessage(null)`).
- Không cho vừa edit vừa reply: chọn reply thì `setEditingMessage(null)` và ngược lại.

### 2.2 `src/pages/Friend/components/DirectChat/DirectChat.tsx`

Làm y hệt 2.1 (component này cũng có `editingMessage`).

## 3. `src/components/Messages/Messages.tsx`

- Thêm prop `onReply: (msg: Message) => void` (optional, mặc định noop để không vỡ chỗ khác).
- Thay TODO:

```ts
const handleReply = (msg: Message) => {
  onReply?.(msg);
};
```

- Không hiện nút Trả lời ở tin đã thu hồi (`isRecalled`) hoặc tin `CONFIG` — hiện `MessageActions` đã bị chặn với `isRecalled`; thêm chặn `messageType === CONFIG` ở `Messages.tsx` (tin CONFIG render `MessageConfig` riêng nên đã không có actions, chỉ cần kiểm tra lại).

## 4. `src/components/Composer/Composer.tsx`

### 4.1 Props

```ts
interface ComposerProps {
  channelId: string;
  editingMessage?: Message | null;
  onCancelEdit?: () => void;
  onSubmitEdit?: (content: string) => void;
  /** Tin đang được trả lời (null = không reply). */
  replyTo?: Message | null;
  onCancelReply?: () => void;
}
```

### 4.2 UI

- Thêm thanh reply **trên** `editingBar` (chỉ một thanh hiện tại: nếu `editingMessage` thì ưu tiên edit, reply target bị reset từ cha).
- Tái dùng style `.editingBar/.editingText/.editingCancel` trong `Composer.module.scss`, thêm class `.replyBar` (có thể `@extend` hoặc copy block, đổi `border-left` sang màu accent phụ nếu muốn phân biệt).
- Nội dung thanh:

```tsx
{replyTo && !editingMessage && (
  <div className={styles.replyBar}>
    <div className={styles.replyInfo}>
      <span className={styles.replyLabel}>Đang trả lời</span>
      <span className={styles.replyAuthor}>{replyAuthorName}</span>
      <span className={styles.replySnippet}>{replySnippet}</span>
    </div>
    <button type="button" className={styles.editingCancel} onClick={onCancelReply} aria-label="Huỷ trả lời">
      <X size={14} />
    </button>
  </div>
)}
```

Trong đó:
- `replyAuthorName` = nickname/fullName/username như `MessageItem`.
- `replySnippet` = `replyTo.deletedAt ? "Tin nhắn đã bị xóa" : (replyTo.content ?? "[Tệp đính kèm]")`, cắt ~80 ký tự, `text-overflow: ellipsis`.

### 4.3 Hành vi

- `Escape` khi đang reply (và không edit) → `onCancelReply()`.
- Sau khi emit `send_message` thành công (về mặt UI là ngay sau emit) → `onCancelReply()`.
- Focus input khi bắt đầu reply: `useEffect(() => { if (replyTo) inputRef.current?.focus(); }, [replyTo?.id])`.

## 5. `src/components/Messages/MessageItem.tsx` - preview

Render preview ngay trên khối nội dung (trước `.text`), kể cả khi tin reply chính nó vẫn còn sống:

```tsx
{msg.replyTo && (
  <div className={styles.replyPreview}>
    <Reply size={12} />
    <span className={styles.replyPreviewAuthor}>{replyAuthorName}</span>
    <span className={styles.replyPreviewText}>
      {msg.replyTo.deletedAt ? "Tin nhắn gốc đã bị xóa" : (msg.replyTo.content ?? "[Tệp đính kèm]")}
    </span>
  </div>
)}
```

- Nếu `replyToId` có nhưng `replyTo` là `null` (tin gốc đã xoá cứng / ngoài phạm vi trả về) → vẫn render dòng "Tin nhắn gốc đã bị xóa" dựa trên `replyToId`:

```tsx
{(msg.replyTo || msg.replyToId) && ( ... )}
```

- Style gợi ý trong `MessageItem.module.scss`:

```scss
.replyPreview {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 65ch;
  padding: 2px $spacing-sm;
  border-left: 2px solid var(--color-border-strong);
  border-radius: 4px;
  font-size: $font-caption-small-size;
  color: var(--color-text-secondary);
  opacity: 0.9;
}

.replyPreviewAuthor {
  font-weight: $weight-label;
  flex-shrink: 0;
  color: var(--color-text);
}

.replyPreviewText {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
```

- Preview **không** hiện khi tin chính đã bị thu hồi (`isRecalled`) — vì tin đã thu hồi chỉ render placeholder "Tin nhắn đã được thu hồi".

## 6. Definition of done

- [x] Bấm Trả lời → thanh reply hiện ở Composer với tên + nội dung tin gốc.
- [x] X / Esc → huỷ reply, input giữ nguyên nội dung đang gõ.
- [x] Chuyển kênh → reply target reset.
- [x] Chọn reply khi đang edit → edit bị huỷ; và ngược lại.
- [x] MessageItem có `replyTo` render preview; `replyTo.deletedAt` render "Tin nhắn gốc đã bị xóa".
- [x] `npx tsc -b` pass, eslint pass.
