# Forward - Phase 2: Client modal

> Repo: `client`. Chi tiết đầy đủ: [docs/foward-message/02-client-modal.md](../../foward-message/02-client-modal.md).

---

## 1. Tóm tắt

- `src/components/ForwardMessageModal/` (tsx + scss).
- API `channelApi.getForwardTargets(search)` + types trong `types/channel.type.ts`.
- `Messages.tsx`: `handleForward(msg)` mở modal (`forwardSource` state), thay TODO rỗng.

## 2. Bổ sung sau khi có Block/Tin nhắn chờ

- Item bạn bè đang có request chờ: badge nhỏ "Tin nhắn chờ" (icon) để user biết chuyển tiếp sẽ rơi vào request.
- Không cần lọc block ở client (server đã lọc), nhưng nếu danh sách cache cũ thì ẩn theo `relation` store nếu có.
- Modal không hiện người bị chặn dù cache cũ.

## 3. Định nghĩa hoàn thành

- [ ] Modal mở từ nút Chuyển tiếp, preview tin gốc đúng.
- [ ] Search debounce, loading, empty state.
- [ ] Chọn đích gọi `onSelect` một lần (chặn double click).
- [ ] eslint + tsc pass.
