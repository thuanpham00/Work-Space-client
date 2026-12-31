# Plan: Tìm kiếm tin nhắn trong khung chat (ChannelChat / DirectChat)

> Mục tiêu: biến ô `Tìm kiếm` đang "chết" ở `ChannelChat.tsx:213` và `DirectChat.tsx:227`
> thành tính năng tìm tin nhắn **trong channel hiện tại**, có debounce, hiển thị list
> kết quả, và khi nhấn vào 1 dòng thì **scroll tới đúng tin nhắn đó** + highlight.

---

## 1. Hiện trạng (đã rà code)

| Thành phần | Đã có | Chưa có |
|---|---|---|
| `client/src/Hooks/useDebounce.ts` | Hook debounce generic (`useDebounce(value, 500)`) | — |
| `client/src/Hooks/local/useScrollMessage.ts` | `scrollToMessage(messageId)` dùng `[data-message-id]` + `scrollIntoView`; `fetchConversationDataMore()` load thêm trang cũ | — |
| `ChannelChat.tsx` / `DirectChat.tsx` | `handleJumpToMessage`, `isSearchingMessage`, `messageIdSearching`, `highlightMessageId`, `Messages` nhận `highlightMessageId` (tự tắt sau 2s) | ô search header chỉ là `<input placeholder="Tìm kiếm">` không `value`/`onChange` |
| `Server GET /channels/:channelId/messages` | Phân trang `page`/`limit`, lọc theo `clearedUpTo` của từng user, `deletedAt: null` | **Không có tham số `search`** |
| `client/src/apis/search.api.ts` + `/search` | Tìm **user & channel**, không tìm tin nhắn | — |

👉 Kết luận: **phải thêm API search message phía server**, sau đó nối dropdown ở 2 màn chat.

---

## 2. Thiết kế API (Server)

### 2.1 Endpoint mới

```
GET /channels/:channelId/messages/search?search=<keyword>
```

Đặt **trước** route `/:channelId/messages` trong `server/src/routes/channel.routes.ts` (hoặc tách path `/:channelId/messages/search` không xung đột vì có thêm segment).

**Guard y hệt `GET /:channelId/messages`:**
- `accessTokenValidator`
- `validateParams(channelIdSchema)`
- `validateQuery(searchMessageQuery)` (chỉ `search`)
- `checkChannelExistAndUserIsMember`

### 2.2 Query params

| Field | Type | Required | Default | Mô tả |
|---|---|---|---|---|
| `search` | string | ✅ (sau trim, min 1, tối đa 100 ký tự) | — | Từ khóa tìm trong `content` |

> **Không phân trang**: trả về **toàn bộ** tin nhắn khớp (sắp `createdAt: desc`), không có `limit`/`page`.

### 2.3 Điều kiện lọc (quan trọng)

Trong `channelServices.getMessagesForDM`, tái dùng chung `where`:

```ts
where: Prisma.MessageWhereInput = {
  channelId,
  deletedAt: null,
  ...(clearedUpTo !== null ? { id: { gt: clearedUpTo } } : {}),
  ...(searchTerm ? { content: { contains: searchTerm, mode: 'insensitive' } } : {})
}
```

- **Phải tôn trọng `clearedUpToMessageId`** của người gọi → không trả tin đã "xóa cuộc trò chuyện" phía mình.
- **Bỏ qua tin đã thu hồi** (`deletedAt != null`) như luồng hiện tại.
- Chỉ tìm `content` (TEXT / EMOJI / FILE có caption). Không tìm trong nội dung attachment hay reply preview.
- `orderBy: { createdAt: 'desc' }`, không `take` (trả toàn bộ kết quả, mới nhất trước).
- Response tái dùng cấu trúc `Message` đầy đủ (`include` giống `getMessagesForDM`: `sender` + nickname, `attachments`, `pinned`, `replyTo`, `reactions`) để list kết quả hiển thị được avatar/tên người gửi + snippet và jump không cần refetch.

```jsonc
{
  "message": "Tìm kiếm tin nhắn thành công",
  "data": {
    "messages": [ /* Message[] — toàn bộ kết quả */ ],
    "total": 12
  }
}
```

### 2.4 Hiệu năng

- `Message` bảng đang có index theo `channelId` + `createdAt`; với `contains` (ILIKE `%term%`)
  ở quy mô 1 channel thì chấp nhận được cho MVP.
- Nếu sau này cần tối ưu: thêm `pg_trgm` GIN index trên `content` hoặc tách full-text search.
- Giới hạn `search.length <= 100` để tránh query nặng.

---

## 3. Client

### 3.1 API wrapper

`client/src/apis/channel.api.ts`:

```ts
searchMessages: (channelId: string, search: string) =>
  Http.get<SuccessResponse<{ messages: Message[]; total: number }>>(
    `/channels/${channelId}/messages/search`,
    { params: { search } }
  )
```

### 3.2 Hook dùng chung (mới)

`client/src/Hooks/local/useSearchMessage.ts`

```ts
export function useSearchMessage(channelId: string, enabled = true) {
  const [keyword, setKeyword] = useState("");
  const [term, setTerm] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Đổi channel → reset keyword & term; mỗi lần gõ → clear timer cũ, set timer 400ms.
  // Tự quản lý timer thay vì dùng useDebounce (tránh React Compiler cache sai giá trị).
  ...
  const query = useQuery({
    queryKey: ["searchMessages", channelId, term],
    queryFn: () => channelApi.searchMessages(channelId, term),
    enabled: enabled && Boolean(channelId) && Boolean(term),
    staleTime: 30_000,
    keepPreviousData: false,
  });
  return { keyword, setKeyword, debouncedKeyword: term, results: query.data?.data.data.messages ?? [], isFetching: query.isFetching };
}
```

- `keyword` rỗng / chỉ khoảng trắng → **không gọi API**, đóng dropdown.
- Đổi `channelId` → reset `keyword` (tránh search từ khóa cũ sang kênh mới).
- Debounce **400ms** (đủ nhanh, không spam request).
- `queryKey` gắn `channelId` → không lẫn kết quả giữa 2 kênh.

### 3.3 Component dropdown dùng chung (mới)

`client/src/components/SearchMessageDropdown/SearchMessageDropdown.tsx`

Props:
```ts
{
  channelId: string;
  keyword: string;
  results: Message[];
  isFetching: boolean;
  onSelect: (message: Message) => void;
}
```

UI:
- Popover/absolute panel ngay dưới ô search trong `headerRight` (z-index cao hơn khung chat).
- Mỗi dòng: avatar + `sender.fullName || sender.username` + giờ gửi + snippet `content` (cắt ~100 ký tự, **highlight từ khóa** khớp bằng `<mark>`).
- Trạng thái:
  - `isFetching` → "Đang tìm..."
  - `results.length === 0` → "Không tìm thấy tin nhắn"
  - Có kết quả → danh sách, tối đa 20 dòng + scroll nội bộ.
- Đóng dropdown khi: click outside, `Escape`, hoặc chọn 1 dòng.

### 3.4 Nối vào `ChannelChat.tsx` & `DirectChat.tsx`

Thay input chết:

```tsx
<SearchMessageDropdown
  channelId={channelId}
  keyword={keyword}
  results={results}
  isFetching={isFetching}
  onSelect={(msg) => handleJumpToMessage(msg.id)}
/>
```

**Tận dụng `handleJumpToMessage` có sẵn** (đã xử lý cả 2 trường hợp):
- Tin đã có trong `messages` → `scrollToMessage(id)` + `highlightMessageId` (highlight 2s rồi tắt).
- Tin chưa được load (nằm ở trang cũ) → bật `isSearchingMessage`, `useEffect` tự gọi `fetchConversationDataMore()` từng trang cho tới khi tìm thấy thì scroll + highlight; nếu tới `totalPages` vẫn không thấy thì dừng (tin có thể đã bị xóa / thu hồi giữa lúc search và jump).

👉 **Không cần sửa `useScrollMessage` hay `Messages`**, trừ khi muốn tối ưu: có thể truyền thẳng `message.createdAt` để nhảy tới trang chứa tin thay vì load tuần tự từng trang (xem mục 5).

### 3.5 Đồng bộ khi có tin mới / xóa tin

- `queryKey: ["searchMessages", channelId, debouncedKeyword]` → invalidate trong:
  - `useChannelSocket` khi `receive_message` / `message_recalled` / `message_edited` / `channel_cleared` **nếu dropdown đang mở** (đơn giản: invalidate unconditional, rẻ vì chỉ chạy khi có query active).
- `channel_cleared` → invalidate `["searchMessages"]` để không còn dòng tin đã xóa.

---

## 4. Luồng người dùng (acceptance criteria)

1. Mở ChannelChat hoặc DirectChat → ô `Tìm kiếm` ở header nhập được chữ.
2. Gõ `"hello"` → sau ~400ms gọi `GET /channels/:id/messages/search?search=hello`.
3. Dropdown hiện list tin chứa `"hello"` (mới nhất trước), có avatar/tên/section snippet highlight.
4. Nhấn vào 1 dòng → dropdown đóng, khung chat **scroll tới đúng tin đó** (nếu cần thì tự load thêm trang cũ), tin được highlight ~2s.
5. Xóa chữ / đổi channel → dropdown đóng, result cũ không lẫn sang channel khác.
6. Tin đã thu hồi hoặc đã "xóa cuộc trò chuyện" phía mình **không xuất hiện** trong kết quả.

---

## 5. Mở rộng

- **Phím tắt (đã làm)**: `Ctrl+F` focus ô search, `↑/↓` chọn dòng, `Enter` nhảy.
- **Tìm theo người gửi** (`senderId`) hoặc **lọc theo loại tin** (file/image) nếu cần sau này.

---

## 6. Danh sách file cần đổi / tạo

| File | Thay đổi |
|---|---|
| `server/src/models/schemas/query.schema.ts` | Thêm `searchMessageQuery` |
| `server/src/services/channel.services.ts` | Thêm `searchMessages(channelId, search, currentUserId)` tái dùng `where`/`include` của `getMessagesForDM`, trả toàn bộ |
| `server/src/controllers/channel.controller.ts` | Thêm `searchChannelMessagesController` |
| `server/src/routes/channel.routes.ts` | Thêm `GET /:channelId/messages/search` |
| `client/src/apis/channel.api.ts` | Thêm `searchMessages` |
| `client/src/Hooks/local/useSearchMessage.ts` | **Mới** — debounce 400ms tự quản lý + query |
| `client/src/components/SearchMessageDropdown/` | **Mới** — UI dropdown + highlight keyword + `Ctrl+F` + `↑↓/Enter` |
| `client/src/pages/Workspace/components/ChannelChat/ChannelChat.tsx` | Thay input chết bằng dropdown |
| `client/src/pages/friend/components/DirectChat/DirectChat.tsx` | Thay input chết bằng dropdown |
| `client/src/Hooks/local/useChannelSocket.ts` + `useSocketChannel.ts` | Invalidate `["searchMessages"]` khi tin đổi / `channel_cleared` |

---

## 7. Ước lượng

- Server: ~1–1.5h (schema + service + controller + route + test bằng curl/DB thật).
- Client: ~2–3h (hook + dropdown + tích hợp 2 màn + test 2 browser).
- Tổng: **nửa ngày**, không đụng vào luồng socket/read-state đã fix.

Bạn đọc thử plan này; nếu OK mình triển khai theo đúng các bước trên (có thể bỏ mục 5 nếu muốn gọn).
