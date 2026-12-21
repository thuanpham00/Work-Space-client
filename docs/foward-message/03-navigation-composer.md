# Phase 3 - Gửi ngay + điều hướng tới đích

> Repo: `client`. Kết quả mong đợi: chọn đích trong modal → tin chuyển tiếp được gửi ngay vào đích → app điều hướng tới
> đúng DM/Channel → user thấy tin vừa gửi và notification xác nhận.

---

## 1. Hàm gửi + điều hướng

`src/utils/forward.ts`:

```ts
import type { Socket } from "socket.io-client";
import type { Message } from "../types/message.type";
import type { ForwardDestination } from "../types/channel.type";

export const forwardMessageTo = ({
  socket,
  navigate,
  target,
  source,
}: {
  socket: Socket | null;
  navigate: (to: string) => void;
  target: ForwardDestination;
  source: Message;
}) => {
  if (!socket) return false;

  socket.emit("send_message", {
    channel_id: target.channelId!,
    content: source.content,
    message_type: source.messageType,
    files: [],
    forwarded_from_message_id: source.id,
  });

  if (target.kind === "dm") {
    navigate(`/friends?channel=${target.channelId}`);
  } else {
    navigate(`/workspaces/${target.workspaceId}?channel=${target.channelId}`);
  }
  return true;
};
```

> Dùng query `channel` cho cả 2 đích để trang đích chọn đúng kênh (phase 3 mục 3) - kể cả khi store đang trỏ kênh khác.

## 2. Gọi từ `ForwardMessageModal`

```tsx
const { notification } = App.useApp();
const socket = useSocket(); // hook socket hiện có của app
const navigate = useNavigate();
const [sendingId, setSendingId] = useState<string | null>(null);

const handleSelect = (target: ForwardDestination) => {
  if (!sourceMessage || sendingId) return;
  setSendingId(target.channelId ?? target.userId);

  const ok = forwardMessageTo({ socket, navigate, target, source: sourceMessage });

  if (!ok) {
    notification.error({ message: "Mất kết nối, vui lòng thử lại", placement: "topRight" });
    setSendingId(null);
    return;
  }

  notification.success({ message: "Đã chuyển tiếp tin nhắn", placement: "topRight", duration: 3 });
  onClose();
};
```

- Item đang gửi: hiện `Spin`/disable, chặn click các item khác (tránh double-send).
- Không cần await server: `send_message` là fire-and-forget socket; tin tới kênh đích qua `receive_message`.
  Nếu cần chắc chắn hơn: lắng nghe `receive_message` khớp `senderId === user.id && content === source.content`
  trong timeout 3s → nếu không thấy thì báo lỗi. v1 có thể bỏ qua.

## 3. Chọn đúng kênh ở trang đích

Hiện app dựa vào `channelStore` (persist). Query `channel` cần được ưu tiên:

- `FriendPage` / `MainFriend` / `SidebarFriend`: đọc `channel` → tìm `channelFriend` tương ứng → `chooseChannelFriend(...)`.
- `WorkspacePage`: trong `useEffect` chọn channel, nếu `searchParams.get("channel")` có trong `dataWorkspaceDetail.categories`
  thì `chooseChannelWorkspace(id, channel.id, channel.name, ...)` cho channel đó, thay vì channel đầu tiên.
- Sau khi áp dụng, xoá param `channel` khỏi URL (`setSearchParams(..., { replace: true })`) để F5 lần sau không ép lại.

Hook dùng chung `src/Hooks/local/useChannelQuery.ts`:

```ts
export default function useChannelQuery() {
  const [searchParams, setSearchParams] = useSearchParams();
  const channelParam = searchParams.get("channel");
  const clear = () => {
    searchParams.delete("channel");
    setSearchParams(searchParams, { replace: true });
  };
  return { channelParam, clear };
}
```

## 4. DM khi `channelId === null`

Với bạn bè chưa từng nhắn, server forward-targets trả `channelId: null`. Hai lựa chọn:

- **Khuyến nghị**: endpoint `forward-targets` luôn trả `channelId` (server lấy hoặc tạo DM channel khi build danh sách,
  hoặc thêm API `POST /channels/dm { userId }` trả channelId). Khi đó client luôn có channel để gửi.
- Hoặc: modal chặn item đó với tooltip "Hãy nhắn tin trước" (đơn giản nhưng kém hữu ích).

v1 chọn: server trả `channelId` nếu đã có; nếu null, client gọi `channelApi.getOrCreateDMChannel(userId)` trước khi gửi.

## 5. Nhãn "Đã chuyển tiếp" ở kênh đích (nếu có phase 1 mục 5)

`MessageItem.tsx`:

```tsx
{msg.forwardedFrom && (
  <div className={styles.forwardedLabel}>
    <Forward size={12} /> Đã chuyển tiếp từ {msg.forwardedFrom.sender.fullName ?? "người dùng"}
  </div>
)}
```

## 6. Notification vs toast

- Success: `notification.success` (đã có pattern trong app).
- Lỗi mất socket: `notification.error`.
- Không dùng `message` (antd message) để đồng bộ style hiện có.

## 7. Định nghĩa hoàn thành

- [ ] Chọn DM → gửi ngay, điều hướng `/friends`, DM đúng người, tin đã hiện.
- [ ] Chọn channel → gửi ngay, điều hướng `/workspaces/<id>?channel=<id>`, đúng channel (kể cả F5).
- [ ] Không gửi 2 lần khi double click.
- [ ] Mất socket → báo lỗi, không điều hướng sai, modal mở lại được.
- [ ] Notification success hiện sau khi gửi.
- [ ] eslint + tsc pass.
