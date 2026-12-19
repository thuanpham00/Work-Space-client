# Phase 3 - Client: component `InviteLinkSettings`

> Kết quả mong đợi: section UI quản lý link mời (xem link hiện tại, copy, thu hồi, tạo mới với 2 chế độ) sẵn sàng để gắn vào tab "Link mời".

---

## 1. File mới

`src/pages/Workspace/components/ChannelSettingsModal/section/InviteLinkSettings.tsx`

## 2. Props & nguồn dữ liệu

Không cần prop - đọc từ store giống `ChannelMemberModal`:

```ts
const channelId = useChannelStore((app) => app.channelId);
const channelName = useChannelStore((app) => app.channelName);
const channelRole = useChannelStore((app) => app.channelRole);
const isPrivate = useChannelStore((app) => app.isPrivate);

// Quyền quản lý link: OWNER/ADMIN mọi kênh, MEMBER chỉ kênh public.
const canManageLink = channelRole === ChannelMemberRole.OWNER
  || channelRole === ChannelMemberRole.ADMIN
  || !isPrivate;
```

## 3. Query link hiện tại

404 = chưa có link → xử lý qua `retry: false` + đọc `error.response.status`:

```ts
const { data, isLoading, refetch } = useQuery({
  queryKey: ["linkInviteChannel", channelId],
  queryFn: () => channelApi.getLinkInviteChannel(channelId),
  enabled: Boolean(channelId) && canManageLink,
  retry: false,          // 404 là trạng thái bình thường, không retry
  staleTime: 1000 * 60 * 5,
});

const activeLink = data?.data.data ?? null; // { code, url, expiresAt } | null
const isExpired = activeLink?.expiresAt ? new Date(activeLink.expiresAt) < new Date() : false;
const hasUsableLink = Boolean(activeLink) && !isExpired;
```

## 4. State form tạo link

```ts
const [mode, setMode] = useState<"never" | "expires">("never");
const [ttl, setTtl] = useState<number>(604800);
```

- `mode === "never"` → gửi `ttlSeconds: null`
- `mode === "expires"` → gửi `ttlSeconds: ttl`

## 5. Mutations

```ts
const queryClient = useQueryClient();
const { notification } = App.useApp();

const createMutation = useMutation({
  mutationFn: () => channelApi.createLinkInviteChannel(channelId, mode === "never" ? null : ttl),
  onSuccess: () => {
    notification.success({ message: "Đã tạo link mời mới", placement: "topRight", duration: 4 });
    queryClient.invalidateQueries({ queryKey: ["linkInviteChannel", channelId] });
  },
});

const revokeMutation = useMutation({
  mutationFn: () => channelApi.revokeLinkInviteChannel(channelId, activeLink!.code),
  onSuccess: () => {
    notification.success({ message: "Đã thu hồi link mời", placement: "topRight", duration: 4 });
    queryClient.invalidateQueries({ queryKey: ["linkInviteChannel", channelId] });
    refetch();
  },
});
```

## 6. Render

### 6.1 Không có quyền

`!canManageLink` → `Empty` "Bạn không có quyền quản lý link mời của kênh riêng tư này." và không render phần còn lại.

### 6.2 Header

```tsx
<h3 className={styles.sectionTitle}>Link mời của kênh {channelName}</h3>
<p className={styles.sectionDesc}>Ai có link đều có thể tham gia kênh (nếu còn quyền truy cập).</p>
```

### 6.3 Khối link hiện tại

- `isLoading` → `<Spin />` + "Đang tải link mời..."
- `hasUsableLink` → input readonly `activeLink.url` + nút copy (`navigator.clipboard` + toast "Đã sao chép link mời", tái dùng class `inviteLinkCopy`) + nút **Thu hồi** bọc `Popconfirm` "Người đã có link sẽ không dùng được nữa. Thu hồi?" (`loading={revokeMutation.isLoading}`)
- hint tĩnh:
  - `expiresAt === null` → "Không hết hạn"
  - có hạn → `Hết hạn lúc ${new Date(expiresAt).toLocaleString("vi-VN", { ... dd/MM/yyyy HH:mm })}`
- `isExpired` → hint "Link đã hết hạn", ẩn input
- `!activeLink` → hint "Kênh chưa có link mời nào."

### 6.4 Form tạo link mới

```tsx
<Radio.Group value={mode} onChange={(e) => setMode(e.target.value)}>
  <Radio value="never">Không hết hạn</Radio>
  <Radio value="expires">Có hạn sử dụng</Radio>
</Radio.Group>

{mode === "expires" && (
  <Select value={ttl} onChange={setTtl} options={[...INVITE_LINK_TTL_OPTIONS]} style={{ width: 160 }} />
)}

<Popconfirm
  title="Link cũ sẽ ngừng hoạt động. Tạo link mới?"
  disabled={!hasUsableLink}
  onConfirm={() => createMutation.mutate()}
>
  <Button type="primary" loading={createMutation.isLoading}>Tạo link mới</Button>
</Popconfirm>
```

> Khi chưa có link / link đã hết hạn thì không cần Popconfirm (không có gì để mất); `onClick` gọi `createMutation.mutate()` trực tiếp.

## 7. Definition of done

- [ ] Xem được link hiện tại, copy, thu hồi.
- [ ] Tạo được link không hết hạn và có hạn (4 preset).
- [ ] 404 được coi là "chưa có link", không hiện lỗi.
- [ ] Không gọi API khi không đủ quyền.
- [ ] eslint + tsc pass.
