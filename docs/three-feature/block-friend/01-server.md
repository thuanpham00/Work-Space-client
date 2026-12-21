# Block - Phase 1: Server (schema, API, relation service)

> Repo: `server`. Kết quả: có API chặn/bỏ chặn/liệt kê, và hàm `getUserRelation` dùng chung cho các feature sau.

---

## 1. Chỗ đặt "ai chặn ai"

`Friend` là 1 row cho cả cặp (`requesterId`, `addresseeId`, unique). `status = BLOCKED` **không cho biết ai chặn ai** → khi A chặn B rồi B chặn A, không phân biệt được, và B không thể "bỏ chặn" thay A.

**Khuyến nghị: thêm bảng riêng `UserBlock`** (một row = một chiều chặn):

```prisma
model UserBlock {
  blockerId  BigInt   @map("blocker_id")
  blockedId  BigInt   @map("blocked_id")
  createdAt  DateTime @default(now()) @map("created_at")

  blocker User @relation("UserBlocksSent", fields: [blockerId], references: [id], onDelete: Cascade)
  blocked User @relation("UserBlocksReceived", fields: [blockedId], references: [id], onDelete: Cascade)

  @@id([blockerId, blockedId])
  @@index([blockedId])
  @@map("user_blocks")
}
```

+ migration. `Friend.status` giữ nguyên (không set BLOCKED) - trạng thái bạn bè và trạng thái chặn là 2 chiều độc lập, giống Messenger. (Nếu muốn hiển thị "đã chặn" trong danh sách bạn thì join `UserBlock`.)

> Phương án thay thế: giữ trong `Friend` + thêm cột `blockedById`. Ít bảng hơn nhưng phải xử lý các case: chưa từng là bạn, cả 2 cùng chặn, bỏ chặn xong status về đâu. Bảng riêng sạch hơn.

## 2. API

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/friends/block` body `{ friendId }` | Chặn |
| DELETE | `/friends/block/:userId` | Bỏ chặn |
| GET | `/friends/blocked` | Danh sách đã chặn (không nhận `search`; UI settings đã bỏ ô tìm kiếm) |
| GET | `/users/:userId/relation` | Trả `getUserRelation` cho UI biết hiện nút Block/Unblock |

Đây là lựa chọn "gom vào friends router" đã chốt ở phần dưới. Không dùng `/users/blocked?search=` nữa.

## 3. Service

`server/src/services/relation.services.ts` (mới):

```ts
export enum UserRelation {
  SELF = 'SELF',
  FRIEND = 'FRIEND',
  BLOCKED_BY_ME = 'BLOCKED_BY_ME',
  BLOCKED_ME = 'BLOCKED_ME',
  REQUEST_PENDING = 'REQUEST_PENDING',
  STRANGER = 'STRANGER',
}

export const getUserRelation = async (viewerId: bigint, targetId: bigint): Promise<UserRelation> => {
  if (viewerId === targetId) return UserRelation.SELF
  const [block, friend] = await Promise.all([
    databaseServices.prisma.userBlock.findMany({
      where: {
        OR: [
          { blockerId: viewerId, blockedId: targetId },
          { blockerId: targetId, blockedId: viewerId },
        ],
      },
    }),
    databaseServices.prisma.friend.findFirst({
      where: {
        OR: [
          { requesterId: viewerId, addresseeId: targetId },
          { requesterId: targetId, addresseeId: viewerId },
        ],
      },
    }),
  ])
  if (block.some((b) => b.blockerId === viewerId)) return UserRelation.BLOCKED_BY_ME
  if (block.length > 0) return UserRelation.BLOCKED_ME
  if (friend?.status === FriendStatus.ACCEPTED) return UserRelation.FRIEND
  if (friend?.status === FriendStatus.PENDING) return UserRelation.REQUEST_PENDING
  return UserRelation.STRANGER
}
```

`blockUser(viewer, target)`:
- Không chặn chính mình.
- `upsert` `UserBlock` (idempotent).
- (Tuỳ chọn) thu hồi pending friend request giữa 2 người.
- Emit socket (phase 4).

`unblockUser(viewer, target)`: `deleteMany` row `{ blockerId: viewer, blockedId: target }`.

## 4. Định nghĩa hoàn thành

- [x] Migration `user_blocks` áp dụng được.
- [x] API block/unblock/list chạy, idempotent (chặn 2 lần không lỗi). Đã smoke test DB thật.
- [x] `getUserRelation` trả đúng 6 trạng thái. Unit test tự động: **chưa có** (mới verify tay).
- [x] tsc + eslint pass.
