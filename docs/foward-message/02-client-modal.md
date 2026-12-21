# Phase 2 - Client: `ForwardMessageModal`

> Repo: `client`. Kết quả mong đợi: bấm Chuyển tiếp → modal hiện danh sách bạn bè + channel đã join (mọi workspace),
> có search, chọn 1 đích → gửi ngay tin chuyển tiếp và điều hướng (phase 3).

---

## 1. File mới

```
src/components/ForwardMessageModal/
  ForwardMessageModal.tsx
  ForwardMessageModal.module.scss
src/Hooks/local/useForwardTargets.ts   (tuỳ chọn - hoặc useQuery ngay trong modal)
```

## 2. API client

`src/apis/channel.api.ts`:

```ts
getForwardTargets: (search = '') =>
  Http.get<SuccessResponse<ForwardTargets>>('/channels/forward-targets', {
    params: { search },
  }),
```

`src/types/channel.type.ts`:

```ts
export type ForwardTargetFriend = {
  userId: string;
  username: string;
  fullName: string | null;
  avatar: string | null;
  status: string;
  channelId: string | null;
};

export type ForwardTargetChannel = {
  channelId: string;
  name: string | null;
  isPrivate: boolean;
  role: ChannelMemberRole;
};

export type ForwardTargetWorkspace = {
  workspaceId: string;
  name: string;
  avatar: string | null;
  channels: ForwardTargetChannel[];
};

export type ForwardTargets = {
  friends: ForwardTargetFriend[];
  workspaces: ForwardTargetWorkspace[];
};
```

## 3. Component

```tsx
interface ForwardMessageModalProps {
  open: boolean;
  /** Tin đang được chuyển tiếp (đủ để lấy content/type/attachments). */
  sourceMessage: Message | null;
  onClose: () => void;
  /** Gửi chuyển tiếp tới đích; phase 3 xử lý (emit + navigate). */
  onSelect: (target: ForwardDestination) => void;
}
```

### UI đề xuất

- `Modal` width 480, `footer={null}`, `destroyOnClose`, `mask={{ closable: true }}`.
- Header: icon `Forward` + "Chuyển tiếp tin nhắn".
- Card preview tin gốc ở đầu (sender, content rút gọn 2 dòng, badge loại tin).
- `Input` search (debounce 400ms) - prefix `Search`.
- Body scroll `max-height: 50vh`:
  - Section "Bạn bè" (`h3` nhỏ + số lượng): item avatar 36 + tên + `@username`.
    Chưa có DM channel thì vẫn cho chọn (phase 3 lấy/tạo DM channel trước khi gửi).
  - Section theo từng workspace: header workspace (avatar + tên) rồi các channel bên dưới
    (icon `Hash` public / `Lock` private, tên, badge member count nếu có).
- Empty khi search không khớp: `Empty` "Không tìm thấy cuộc trò chuyện nào".
- Loading lần đầu: `Loading` trong body.
- Click item → `onSelect(target)`; modal cha xử lý gửi + điều hướng rồi đóng.

### Kiểu dữ liệu đích

```ts
export type ForwardDestination =
  | { kind: "dm"; channelId: string | null; userId: string; name: string }
  | { kind: "channel"; workspaceId: string; channelId: string; channelName: string; role: ChannelMemberRole; isPrivate: boolean };
```

## 4. Wiring từ `Messages.tsx`

Hiện tại:

```tsx
const handleForward = (_msg: Message) => {
      // TODO: mở modal chọn kênh để chuyển tiếp.
    };
```

Đổi thành:

```tsx
const [forwardSource, setForwardSource] = useState<Message | null>(null);

const handleForward = (msg: Message) => setForwardSource(msg);

// trong JSX, cạnh children:
<ForwardMessageModal
  open={Boolean(forwardSource)}
  sourceMessage={forwardSource}
  onClose={() => setForwardSource(null)}
  onSelect={handleSelect}
/>
```

`handleSelect` (gửi ngay + điều hướng) triển khai ở phase 3 - `forwardMessageTo` trong `src/utils/forward.ts`.

> `Messages.tsx` không nằm trong router, cần `useNavigate` từ `react-router-dom` - truyền callback xuống hoặc dùng
> hook ngay trong `Messages` (đã nằm dưới `MainLayout` → có Router context).

## 5. Định nghĩa hoàn thành

- [ ] Bấm Chuyển tiếp mở modal, preview đúng tin, danh sách đủ bạn bè + channel.
- [ ] Search hoạt động, không gọi API mỗi keystroke (debounce).
- [ ] Chọn đích gọi đúng callback, modal đóng.
- [ ] Không gọi API khi modal đóng.
- [ ] eslint + tsc pass.
