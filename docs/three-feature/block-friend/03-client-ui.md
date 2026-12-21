# Block - Phase 3: Client UI

> Repo: `client`. Kết quả: user chặn/bỏ chặn từ profile hoặc chat header, thấy trạng thái rõ ràng, không bấm nhầm.

---

## 1. Điểm đặt nút

| Profile user (panel thông tin DM) | `pages/friend/components/InfoUser/sections/PrivacySection.tsx` | ✅ "Chặn"/"Bỏ chặn" (dùng `useBlockUser`) |
| Menu header DM (dropdown) | `DirectChat.tsx` | ❌ Chưa có item riêng; thay bằng banner thay composer |
| List bạn bè | `FriendCard` / context menu | ❌ Chưa implement |

Ngoài ra đã có trang Settings → Tài khoản → **Danh sách chặn** (`SettingAccount/Components/BlockedUsersPage.tsx`): liệt kê + bỏ chặn, không có ô tìm kiếm.

Cùng 1 hook `useBlockUser(userId)` dùng lại mọi nơi đã implement.

## 2. Hook + API

`src/apis/friend.api.ts` (+ `user.api.ts` cho relation):

```ts
friendApi.blockUser: (friendId: string) => Http.post('/friends/block', { friendId }),
friendApi.unblockUser: (userId: string) => Http.delete(`/friends/block/${userId}`),
friendApi.getBlockedUsers: () => Http.get('/friends/blocked'),
userAPI.getUserRelation: (userId: string) => Http.get(`/users/${userId}/relation`),
```

`src/Hooks/local/useBlockUser.ts`:

```ts
const blockMutation = useMutation(() => friendApi.blockUser(friendId), {
  // Không invalidate ở mutation: socket `friend_blocked`/`friend_unblocked` invalidate tập trung ở useSocketFriend.
  onSuccess: () => notification.success({ message: 'Đã chặn người dùng', placement: 'topRight' }),
});
```

API thật: `POST /friends/block { friendId }`, `DELETE /friends/block/:userId`, `GET /users/:userId/relation`.

## 3. Confirm modal

`modal.confirm`:

- Chặn: "Chặn {tên}? Hai bạn sẽ không nhắn tin cho nhau được. Lịch sử chat không bị xoá."
- Bỏ chặn: "Bỏ chặn {tên}? Hai bạn có thể nhắn tin lại."
- `okText: "Chặn"`, `okButtonProps: { danger: true }`.

## 4. Trạng thái UI

- Đã chặn (BLOCKED_BY_ME): profile hiện "Bạn đã chặn người này" + nút "Bỏ chặn"; chat composer disabled với placeholder "Bạn đã chặn người này".
- Bị chặn (BLOCKED_ME): không hiện "đã bị chặn"; composer disabled placeholder trung tính "Không thể nhắn tin cho người này" (hoặc vẫn cho bấm gửi nhưng server từ chối → toast).
- Sidebar: không cần ẩn DM đã chặn (giữ lịch sử), chỉ badge trạng thái nhỏ nếu muốn.
- Forward/invite modal: không có người bị chặn (server đã lọc, client không cần lọc lại).

## 5. Định nghĩa hoàn thành

- [x] Chặn/bỏ chặn từ panel thông tin DM → DM đó không gửi được, UI hiện banner.
- [x] Bỏ chặn → gửi lại được, lịch sử còn (verify API + socket).
- [x] Confirm trước khi chặn/bỏ chặn (modal.confirm trong `useBlockUser`).
- [x] Không lộ "bị chặn" với người kia (banner bên bị chặn dùng text trung tính).
- [x] Settings → Danh sách chặn: liệt kê + bỏ chặn, empty state icon trên/text dưới.
- [x] eslint + tsc pass.

Gap: ProfileModal toàn cục và FriendCard chưa có nút chặn; menu dropdown header DM chưa có.
