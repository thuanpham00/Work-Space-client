# Phase 2 - Client: member xem link, ẩn tạo/thu hồi

> Repo: `client`. Kết quả mong đợi: MEMBER kênh public thấy link + nút copy, không thấy form tạo và nút thu hồi; ADMIN/OWNER giữ nguyên flow.

---

## 1. Vấn đề

- `useChannelPermissions.canManageLink` trước đó dùng chung cho cả xem và quản lý.
- `InviteLinkSettings` ẩn toàn bộ UI khi không có `canManageLink`.
- `ChannelMemberModal` phải hiển thị link với member public.

## 2. Việc cần làm

### 2.1 `src/Hooks/useChannelPermissions.ts`

```ts
/** Xem link ACTIVE: như mời trực tiếp (ADMIN/OWNER mọi kênh, MEMBER kênh public). */
const canViewLink = canInvite;
/** Tạo / thu hồi link: chỉ ADMIN/OWNER (server chặn bằng requireChannelAdmin). */
const canManageLink = isAdminOrOwner;
```

### 2.2 `src/pages/Workspace/components/ChannelSettingsModal/section/InviteLinkSettings.tsx`

- Query GET `enabled: channelId && !isPrivate && canViewLink`.
- Khối "Link hiện tại" hiển thị với mọi người có `canViewLink`.
- Nút "Thu hồi" chỉ render khi `canManageLink`.
- Khối "Tạo link mới" + modal thu hồi chỉ render khi `canManageLink`.
- Nếu `!canViewLink` → notice, không gọi API.

### 2.3 `src/pages/Workspace/components/ChannelSettingsModal/ChannelSettingsModal.tsx`

- Menu "Link mời" theo `canViewLink` (member public vẫn thấy tab, nội dung tự ẩn phần quản lý).

### 2.4 `src/pages/Workspace/components/ChannelMemberModal/ChannelMemberModal.tsx`

- Query link `enabled: ... && canViewLink && !isPrivate`.
- Hiển thị `InviteLinkSection` cho member public (như ADMIN/OWNER); private vẫn là notice.
- Bỏ `InviteLinkAdminOnlyNotice` (không còn dùng).

## 3. Definition of done

- [x] MEMBER kênh public: thấy link + copy; không có form tạo, không có nút thu hồi.
- [x] MEMBER kênh private: notice, không gọi API.
- [x] ADMIN/OWNER kênh public: flow tạo/thu hồi không đổi.
- [x] ADMIN/OWNER kênh private: notice "kênh riêng tư không hỗ trợ link".
- [x] `npx tsc -b` pass, eslint pass.
