# Tin nhắn chờ - Phase 1: Server (schema, DM chung, API)

> Repo: `server`. Kết quả: DM với người lạ có trạng thái chờ, có API để người nhận xem/chấp nhận/từ chối.

---

## 1. Hai hướng lưu trạng thái chờ

| Hướng | Cách làm | Ưu | Nhược |
|---|---|---|---|
| **A. Trạng thái trên ChannelMember (khuyến nghị)** | Thêm cột `requestStatus` vào `ChannelMember` của **người nhận** | Không đổi schema Channel, tách theo từng user, dùng lại mốc clear | Phải lọc ở mọi query sidebar |
| B. Channel trạng thái | Thêm `requestStatus` vào `Channel` (chung cả 2 người) | Query sidebar đơn giản | Trạng thái là của cả channel, khó khi A accept còn B block... |

Chọn **A**:

```prisma
enum DMRequestStatus {
  NONE     @map("none")     // DM bình thường
  PENDING  @map("pending")  // đang chờ người này duyệt
  ACCEPTED @map("accepted")
  DECLINED @map("declined")
}

model ChannelMember {
  // ...
  dmRequestStatus DMRequestStatus @default(NONE) @map("dm_request_status")
  @@index([userId, dmRequestStatus])
}
```

- Người **nhận** request: `PENDING`.
- Người **gửi**: `NONE` (vẫn thấy hội thoại của mình).
- Accept: người nhận → `ACCEPTED` (hoặc `NONE`). Decline: `DECLINED` và ẩn DM với người nhận.

## 2. `getOrCreateDM` (nền tảng chung)

Hiện DM chỉ tạo trong `acceptFriend`. Tách ra:

```ts
export const getOrCreateDM = async (userA: bigint, userB: bigint) => {
  const existing = await databaseServices.prisma.channel.findFirst({
    where: {
      type: ChannelType.DM,
      deletedAt: null,
      AND: [
        { members: { some: { userId: userA } } },
        { members: { some: { userId: userB } } },
      ],
    },
  });
  if (existing) return existing;
  // create channel + 2 members (+ config, nicknames như acceptFriend)
}
```

Lưu ý: `findFirst` cần đảm bảo đúng cặp 2 người (DM luôn 2 member) - có thể đếm members hoặc lưu `dmKey` unique (vd `min(a,b)-max(a,b)` cột unique) để tránh tạo trùng khi race. **Khuyến nghị thêm `dmKey String? @unique`** trên Channel cho DM.

## 3. Khi socket `send_message` vào DM

Pseudo (`socket/utils.ts` / guard):

```
relation = getUserRelation(sender, receiver)
if (relation === BLOCKED_*) return
dm = getOrCreateDM(sender, receiver)
if (receiverMember.dmRequestStatus === DECLINED) return (hoặc tạo request mới nếu cho phép)
if (receiverMember.dmRequestStatus !== ACCEPTED && relation !== FRIEND) {
   // tin đầu tiên hoặc tin tiếp: đánh dấu PENDING (chỉ khi đang NONE)
   set receiverMember.dmRequestStatus = PENDING
   emit "dm_request_received" tới user:{receiver}
}
// vẫn tạo message bình thường để cả 2 thấy trong channel, nhưng:
// - KHÔNG tăng unread/sidebar chính của receiver (dùng unread riêng request)
```

Chốt chi tiết: tin của người lạ có hiện ở sidebar chính của người nhận không? Khuyến nghị **không** - chỉ hiện trong Tin nhắn chờ.

## 4. API

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/channels/requests?page=&limit=&search=` | Danh sách request chờ của user (kèm member + tin nhắn đầu) |
| POST | `/channels/:channelId/request/accept` | Chấp nhận (chỉ member PENDING của mình) |
| POST | `/channels/:channelId/request/decline` | Từ chối |
| GET | `/channels/requests/count` | Badge |
| GET | `/channels/:channelId/request` | Chi tiết 1 request (mở từ profile) |

Tất cả yêu cầu `accessTokenValidator` + kiểm tra user là member của channel với `dmRequestStatus = PENDING` (trừ list/count).

## 5. Service

- `getDMRequests(userId, query)`: join ChannelMember PENDING → channel → member còn lại + 1 tin nhắn mới nhất (không áp mốc clear của người gửi, nhưng áp mốc clear của người nhận).
- `acceptDMRequest(userId, channelId)`: set `dmRequestStatus = ACCEPTED`; xoá unread request; (tuỳ chọn) tạo friend nếu chính sách auto-friend; emit socket.
- `declineDMRequest(userId, channelId)`: set `DECLINED`; ẩn với người nhận; giữ channel.

## 6. Định nghĩa hoàn thành

- [ ] Migration thêm `dmRequestStatus` (+ `dmKey` nếu chọn).
- [ ] `getOrCreateDM` dùng được ở request và forward, không tạo trùng khi gọi đồng thời.
- [ ] API list/accept/decline/count chạy đúng quyền.
- [ ] Người lạ nhắn → request PENDING, không lẫn sidebar chính.
- [ ] tsc + eslint pass.
