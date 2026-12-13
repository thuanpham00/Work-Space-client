# Phase 4 - Client: UI (lift state)

> Mục tiêu: chọn "Chỉnh sửa" ở tin nhắn → nội dung đổ xuống Composer → Enter lưu → cập nhật list + đồng bộ socket.
> Đây là phase chính của cách **lift state lên parent**.

---

## 4.1 `Messages.tsx`

- Thêm prop:

```ts
onEdit?: (msg: Message) => void;
```

- Thay `handleEdit`:

```ts
const handleEdit = (msg: Message) => {
  onEdit?.(msg);
};
```

- Truyền xuống `MessageItem` (`onEdit={handleEdit}`) - `MessageItem` đã có prop `onEdit: (msg: Message) => void` và đã truyền vào `MessageActions`.

## 4.2 `Composer.tsx`

Props mới:

```ts
interface ComposerProps {
  channelId: string;
  editingMessage?: Message | null;
  onCancelEdit?: () => void;
  onSubmitEdit?: (content: string) => void;
}
```

Logic:

1. `useEffect` khi `editingMessage` đổi:

```ts
useEffect(() => {
  if (!editingMessage) return;
  setInputValue(editingMessage.content);
  inputRef.current?.focus();
}, [editingMessage]);
```

2. `handleSendMessage`:

```ts
const handleSendMessage = (e?: React.FormEvent | React.KeyboardEvent) => {
  e?.preventDefault();

  if (editingMessage) {
    const next = inputValue.trim();
    if (!next) return;
    onSubmitEdit?.(next);
    setInputValue("");
    return;
  }

  // ... logic gửi tin như cũ
};
```

3. Escape để huỷ: `onKeyDown` trên input → `if (e.key === "Escape") { onCancelEdit?.(); setInputValue(""); }`.

4. UI:
   - Placeholder: `editingMessage ? "Chỉnh sửa tin nhắn..." : "Nhắn"`.
   - Thanh nhỏ phía trên input hiển thị "Đang chỉnh sửa tin nhắn" + nút X (`onCancelEdit`).
   - Nút send vẫn hiện khi có nội dung.

> `Composer` được render bên trong `<Messages>` dưới dạng `children` (xem `ChannelChat.tsx`), nên props được truyền từ page xuống trực tiếp.

## 4.3 `ChannelChat.tsx`

```ts
const [editingMessage, setEditingMessage] = useState<Message | null>(null);
```

Hàm submit (optimistic):

```ts
const handleSubmitEdit = (content: string) => {
  if (!editingMessage || !channelId) return;

  const targetId = editingMessage.id;
  const nextUpdatedAt = new Date().toISOString();

  // Optimistic: cập nhật ngay trên UI
  setMessages((prev) =>
    prev.map((msg) =>
      msg.id === targetId ? { ...msg, content, updatedAt: nextUpdatedAt } : msg,
    ),
  );
  setEditingMessage(null);

  channelApi
    .editMessage(channelId, targetId, content)
    .catch(() => {
      // Lỗi → refetch trang tin nhắn để khôi phục dữ liệu đúng
      queryClient.invalidateQueries({ queryKey: ["messageChannel", channelId] });
    });
};
```

Socket:

```ts
onMessageEdited: (payload) => {
  // Đóng edit nếu chính mình vừa sửa tin đang edit
  setEditingMessage((current) => (current?.id === payload.messageId ? null : current));

  setMessages((prev) =>
    prev.map((msg) =>
      msg.id === payload.messageId
        ? { ...msg, content: payload.content, updatedAt: payload.updatedAt }
        : msg,
    ),
  );
},
```

Truyền props:

```tsx
<Messages
  // ...
  onEdit={setEditingMessage}
>
  <Composer
    channelId={channelId}
    editingMessage={editingMessage}
    onCancelEdit={() => setEditingMessage(null)}
    onSubmitEdit={handleSubmitEdit}
  />
</Messages>
```

## 4.4 `DirectChat.tsx`

Làm y hệt `ChannelChat`: `editingMessage` state, `handleSubmitEdit`, `onMessageEdited` trong `useChannelSocket`, truyền `onEdit` vào `<Messages>` và props vào `<Composer>`.

## 4.5 Hiển thị "(đã chỉnh sửa)"

Tuỳ chọn: trong `MessageItem.tsx`, nếu `msg.updatedAt > msg.createdAt` hiển thị nhãn nhỏ "(đã chỉnh sửa)" cạnh timestamp.

```tsx
{new Date(msg.updatedAt).getTime() > new Date(msg.createdAt).getTime() && (
  <span className={styles.edited}> (đã chỉnh sửa)</span>
)}
```

## Checklist

- [x] `Messages` nhận `onEdit` và gọi trong `handleEdit`
- [x] `Composer` nhận `editingMessage` / `onCancelEdit` / `onSubmitEdit`, đổ nội dung + focus
- [x] Enter lưu, Escape huỷ, placeholder + thanh "đang chỉnh sửa"
- [x] `ChannelChat`: state + optimistic + API + socket handler
- [x] `DirectChat`: state + optimistic + API + socket handler
- [x] (Tuỳ chọn) nhãn "(đã chỉnh sửa)"
