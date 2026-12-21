# Forward - Phase 3: Gửi ngay + điều hướng

> Repo: `client`. Chi tiết đầy đủ: [docs/foward-message/03-navigation-composer.md](../../foward-message/03-navigation-composer.md).

---

## 1. Tóm tắt hành vi (hướng B)

```
chọn đích → socket.emit("send_message", {...}) → navigate tới kênh đích → notification success
```

`src/utils/forward.ts`:

```ts
export const forwardMessageTo = ({ socket, navigate, target, source, channelId }) => {
  if (!socket) return false;
  socket.emit("send_message", {
    channel_id: channelId,
    content: source.content,
    message_type: source.messageType,
    files: [],
    forwarded_from_message_id: source.id,
  });
  navigate(
    target.kind === "dm"
      ? `/friends?channel=${channelId}`
      : `/workspaces/${target.workspaceId}?channel=${channelId}`,
  );
  return true;
};
```

## 2. Điểm cần chú ý khi chạy sau Tin nhắn chờ

- Nếu DM đích đang `PENDING` (phía người nhận), tin sẽ vào request - đúng, không cần client xử lý khác.
  Nhưng **điều hướng** `/friends?channel=...` của người gửi: họ thấy DM của mình bình thường (người gửi không có request), OK.
- Nếu đích là người đã chặn mình (race sau khi mở modal): server bỏ qua emit → client vẫn navigate.
  Giảm thiểu: nghe `receive_message` khớp trong 3s, nếu không có thì báo lỗi và không giữ notification success (xem doc gốc mục 2).
- Double click: `sendingId` state.
- Mất socket: không navigate, báo lỗi, giữ modal.

## 3. Query `channel` ở trang đích

- `useChannelQuery` hook đọc/xoá `?channel=`.
- `WorkspacePage` ưu tiên channel từ query thay vì channel đầu tiên.
- `FriendPage`/`SidebarFriend` chọn đúng DM theo `channel`.

## 4. Định nghĩa hoàn thành

- [ ] Forward DM → điều hướng đúng DM, tin đã gửi.
- [ ] Forward channel → đúng workspace + channel.
- [ ] Double click không gửi 2 lần.
- [ ] Mất socket báo lỗi, không điều hướng sai.
- [ ] eslint + tsc pass.
