# Phase 4 - Client UI

> Kết quả mong đợi: menu kick hiện đúng theo quyền, có confirm, gọi API và cập nhật UI ngay.

---

## 1. Quyền trong `MemberItemChannel.tsx`

Hiện tại:

```24:26:src/components/MemberListChannel/MemberItemChannel.tsx
  const isChannelOwner = viewerRole === ChannelMemberRole.OWNER;
  const canManageMember = isChannelOwner && member.role !== ChannelMemberRole.OWNER;
```

Đổi thành logic theo ma trận đã chốt:

```ts
const isChannelOwner = viewerRole === ChannelMemberRole.OWNER;
const isChannelAdmin = viewerRole === ChannelMemberRole.ADMIN;
const isSelf = userId === member.userId;

const canKick =
  !isSelf &&
  member.role !== ChannelMemberRole.OWNER &&
  (isChannelOwner || (isChannelAdmin && member.role === ChannelMemberRole.MEMBER));
```

- Giữ `canManageMember` (gán/gỡ admin) theo owner-only như cũ.
- Item "Xóa khỏi kênh" chỉ render khi `canKick`.

## 2. Mutation

```ts
const queryClient = useQueryClient();

const kickMutation = useMutation({
  mutationFn: () => channelApi.kickMember(channelId, member.userId),
  onSuccess: () => {
    notification.success({ message: 'Đã xóa thành viên khỏi kênh', placement: 'topRight' });
    queryClient.invalidateQueries({ queryKey: ['channelDetail', channelId] });
  },
});
```

## 3. Confirm

Dùng `Popconfirm` hoặc `Modal.confirm`:

- Nội dung: `Xóa {member.fullName} khỏi kênh?`
- Nếu target là ADMIN: thêm cảnh báo `Người này đang là quản trị viên.`
- Nút: Hủy / Xóa (danger).

## 4. Menu items

```ts
{
  key: 'kick',
  label: 'Xóa khỏi kênh',
  icon: <UserMinus size={16} />,
  danger: true,
  onClick: () => confirmKick(target),
}
```

Bỏ `console.log` hiện tại.

## 5. Hiển thị danh sách

`MemberListChannel` nhận `channel.members` từ `GET /channels/:id`. Vì server đã đổi target thành `LEFT`, sau khi invalidate `channelDetail` thành viên đó tự biến mất khỏi danh sách. Không cần filter client.

## 6. Checklist

- [x] `canKick` đúng ma trận
- [x] Ẩn menu với chính mình và với OWNER
- [x] Confirm + cảnh báo khi target là ADMIN
- [x] Mutation + invalidate
- [x] Không ảnh hưởng `InfoChannel` (dùng chung component)
