# Roadmap 3 tính năng (block / tin nhắn chờ / chuyển tiếp)

> Đọc thử theo thứ tự triển khai đề xuất. Mỗi thư mục con là 1 tính năng, chia phase nhỏ.
> Thứ tự: **Chặn bạn bè → Tin nhắn chờ → Chuyển tiếp**.

---

## 1. Vì sao thứ tự này

```
Block (quyền nền)
   └──> Tin nhắn chờ (DM với người lạ phải biết bị chặn chưa)
           └──> Chuyển tiếp (danh sách đích phải lọc block, DM pending)
```

- **Block trước**: request và forward đều phải hỏi "người này có bị chặn không?". Làm sau sẽ phải quay lại sửa cả hai.
- **Tin nhắn chờ trước forward**: request thay đổi ngữ nghĩa tạo DM (DM có thể ở trạng thái chờ). Forward cần gửi vào DM → làm sau sẽ đọc đúng một hàm đã chuẩn hoá.
- **Forward sau cùng**: feature cô lập nhất, chỉ thêm UI + 1 endpoint, không đổi hành vi cũ. Làm sau được hưởng lợi từ cả hai feature trước.

Nếu cần demo nhanh thì có thể đảo forward lên đầu, chấp nhận sửa nhỏ ở forward sau khi có block/request.

## 2. Nền tảng dùng chung (làm trước cả 3)

| Việc | Lý do | Gợi ý vị trí |
|---|---|---|
| Gom tạo/lấy DM channel về 1 chỗ `getOrCreateDM(userA, userB)` | Hiện DM chỉ được tạo trong `acceptFriend` (`friend.services.ts`); request + forward đều cần | `server/src/services/channel.services.ts` hoặc `dm.services.ts` |
| Hàm quan hệ tổng hợp `getUserRelation(viewer, target)` → `SELF / FRIEND / BLOCKED_BY_ME / BLOCKED_ME / STRANGER / REQUEST_PENDING` | Block, request, forward đọc cùng một nguồn | `server/src/services/relation.services.ts` |
| Chính sách "ai được nhắn ai" gom 1 chỗ | Tránh mỗi feature tự check một kiểu | middleware/socket guard |

## 3. Mốc

| Mốc | Feature | Tài liệu | Ước lượng độ lớn |
|---|---|---|---|
| 1 | Chặn bạn bè | [block-friend/00-overview.md](./block-friend/00-overview.md) | Vừa (server guard nhiều entry point) |
| 2 | Tin nhắn chờ | [pending-message/00-overview.md](./pending-message/00-overview.md) | Lớn (thêm trạng thái DM, UI mới) |
| 3 | Chuyển tiếp | [forward-message/00-overview.md](./forward-message/00-overview.md) | Nhỏ (đã có docs gốc `docs/foward-message/`) |
| 4 | Hồi quy chung | kiểm tra clear conversation, reply, edit, reaction, unread, socket đa tab sau khi 3 feature chồng lên nhau | - |

## 4. Hiện trạng liên quan (đọc trước khi code)

- `FriendStatus` đã có `BLOCKED` (`schema.prisma`) nhưng **chưa có API/logic block nào**.
- `Friend` là 1 row 2 chiều `requesterId` / `addresseeId`, unique cặp - block cần biết **ai chặn ai** (xem `block-friend/01-server.md`).
- DM channel hiện chỉ được tạo khi accept kết bạn (`friend.services.ts` → `acceptFriend`).
- Nút Chuyển tiếp đã có UI (`MessageActions.tsx`) nhưng handler rỗng (`Messages.tsx` → `handleForward`).
