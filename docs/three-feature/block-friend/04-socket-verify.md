# Block - Phase 4: Socket, đồng bộ đa tab & test

> Repo: server + client. Kết quả: chặn ở tab này thì tab khác / người kia được đồng bộ đúng, và có checklist test.

---

## 1. Socket events

| Event | Hướng | Room | Payload |
|---|---|---|---|
| `friend_blocked` | server → client | `user:{blockerId}` và `user:{blockedId}` | `{ blockerId, blockedId }` |
| `friend_unblocked` | server → client | `user:{blockerId}` và `user:{blockedId}` | `{ blockerId, blockedId }` |

- Gửi cho cả 2 phía: người chặn đồng bộ UI (nút Bỏ chặn), người bị chặn đóng được composer đang mở.
- Payload hiện tại gồm `blockerId`/`blockedId` cho cả 2 recipient; client **không render** lý do/ai chặn ai cho phía bị chặn (banner trung tính). Nếu muốn ẩn hoàn toàn `blockerId` khỏi event phía bị chặn → cần normalize payload theo recipient (gap nhỏ).

## 2. Client handler

`src/Hooks/global/useSocketFriend.ts` (hoặc file socket friend hiện có):

```ts
useSocketEvent(SOCKET_LISTEN_EVENT.FRIEND_BLOCKED, ({ blockerId, blockedId }) => {
  queryClient.invalidateQueries({ queryKey: ['friendsChannels'] });
  queryClient.invalidateQueries({ queryKey: ['relation'] });
  // Nếu DM đang mở thuộc cặp này → disable composer ngay.
});
```

## 3. Test checklist

- [ ] A chặn B từ panel info → B's tab đang mở DM với A: composer bị disable/không gửi được (cần test UI 2 tab).
- [ ] A ở tab 2: nút chuyển sang "Bỏ chặn" ngay (socket) — code đã invalidate, chưa test tay đa tab.
- [x] Gửi tin bằng script gọi `isDmBlocked` trực tiếp → server từ chối (smoke test DB thật).
- [ ] B không thấy A trong forward targets/invite list, và ngược lại (invite list đã lọc server; forward chưa có UI).
- [x] Bỏ chặn → cả 2 gửi lại được (smoke test DB thật).
- [x] Block rồi F5 → trạng thái vẫn đúng (đọc từ API relation, `enabled` + socket invalidate).
- [x] Group channel chung: A và B vẫn thấy tin nhau (logic `isDmBlocked` chỉ áp DM).
- [x] Không lộ thông tin "ai chặn ai" qua message lỗi (HTTP trả 403 trung tính; socket silent drop).

## 4. Định nghĩa hoàn thành

- [x] Socket 2 chiều hoạt động, emit cho cả 2 user room + invalidate tập trung ở `useSocketFriend`.
- [ ] Checklist test tay đa tab hoàn tất; chưa có automated test (unit/integration).

## 5. Settings danh sách chặn (phase bổ sung)

- [x] Menu cấp 2 "Danh sách chặn" dưới "Tài khoản" trong Settings.
- [x] Gọi `GET /friends/blocked` (không search), list avatar/tên/thời gian chặn.
- [x] Nút Bỏ chặn → confirm → `DELETE /friends/block/:userId`, cache refresh qua socket.
- [x] Empty state: icon trên, text "Bạn chưa chặn ai" bên dưới.
