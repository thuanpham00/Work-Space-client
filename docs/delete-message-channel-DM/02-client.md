# Phase 2 - Client: menu "Xóa cuộc trò chuyện" + reset UI

> Repo: `client`. Kết quả mong đợi: bấm "Xóa cuộc trò chuyện" trong DM → khung chat trống ngay (optimistic), sidebar vẫn còn row chat, mở lại vẫn nhắn được.

---

## 1. API client

`src/apis/channel.api.ts`:

```ts
/** Xóa cuộc trò chuyện phía mình (kiểu WhatsApp) - không ảnh hưởng người kia. */
clearConversation: (channelId: string) => {
  return Http.delete<SuccessResponse<{ clearedUpToMessageId: string | null; clearedAt: string }>>(
    `/channels/${channelId}/messages`,
  );
},
```

## 2. Điểm đặt menu

DM đang mở ở `FriendPage` → `DirectChat` (`src/pages/Friend/components/DirectChat/DirectChat.tsx`).

- Thêm menu (Dropdown) ở header cạnh nút panel, item "Xóa cuộc trò chuyện" (icon `Trash2`, danger).
- Dùng `modal.confirm` của antd (`App.useApp()`), nội dung: "Chỉ bạn không thấy cuộc trò chuyện này nữa. Người kia vẫn giữ tin nhắn."
- `okText: "Xóa"`, `okButtonProps: { danger: true }`.

## 3. Mutation + reset

```ts
const clearMutation = useMutation(() => channelApi.clearConversation(channelId as string), {
  onSuccess: () => {
    setMessages([]);
    setPagination({ page: 1, totalPages: 0 });
    queryClient.invalidateQueries({ queryKey: ["messageChannel", channelId] });
    queryClient.invalidateQueries({ queryKey: ["friendsChannels"] });
    notification.success({ message: "Đã xóa cuộc trò chuyện", placement: "topRight", duration: 4 });
  },
});
```

Optimistic (tùy chọn): `onMutate` → lưu list hiện tại, set rỗng; `onError` → rollback.

Sau khi xóa:
- `Messages` không còn tin → hiện `HeadChat` empty state (mode `dm`) như chat mới.
- Composer vẫn hoạt động; gửi tin mới → tin đó là đầu tiên phía mình.
- Row chat vẫn trong `SidebarFriend` (không xóa channel), preview tin nhắn do phase 1 lọc.

## 4. UI empty state

Kiểm tra `HeadChat` mode `dm`: khi đã xóa, subtitle có thể là "Chưa có tin nhắn nào" hoặc gợi ý "Nhắn tin đầu tiên". Không cần component mới nếu đã có empty state.

## 5. Định nghĩa hoàn thành

- [ ] Menu hiện trong DM, chỉ với channel DM.
- [ ] Confirm xong → khung chat trống ngay, không reload.
- [ ] Sidebar vẫn còn row chat; preview không còn tin cũ.
- [ ] Gửi tin mới sau khi xóa → hiện đúng, không lỗi phân trang.
- [ ] B (người kia) vẫn thấy đủ lịch sử.
- [ ] `npx tsc --noEmit -p tsconfig.app.json` + eslint pass.
