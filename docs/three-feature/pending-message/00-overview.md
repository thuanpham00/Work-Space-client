# Tin nhắn chờ (pending-message)

> Mục tiêu: người lạ nhắn A → DM vẫn hiện trong **Tin nhắn trực tiếp** nhưng được gắn **nhãn "Chờ"**;
> A đọc tin và bấm **Chấp nhận / Từ chối / Chặn** ngay trong banner của khung chat đó.
> **Không có tab "Tin nhắn chờ" riêng.**

---

## 1. Quy tắc nghiệp vụ đã chốt

- **Ai bị coi là "người lạ"?** Chưa có `Friend.status = ACCEPTED` với người nhận (không phụ thuộc cùng workspace).
- **Chờ ở đâu?** Tin nằm trong **cùng 1 DM channel** (`ChannelType.DM`), phân biệt bằng **`ChannelMember.dmRequestStatus` của riêng người nhận**:
  - Người gửi: `NONE` (vẫn thấy hội thoại đã gửi).
  - Người nhận: `PENDING` → `ACCEPTED` / `DECLINED`.
  - Channel group/workspace: `NONE` mặc định, **không đọc/ghi**.
- **Chấp nhận kết bạn:** chỉ đổi `Friend.status = ACCEPTED`, **không tạo channel DM** (`acceptFriend` không gọi `getOrCreateDM`). Ví dụ có 10 bạn bè thì `Tin nhắn trực tiếp` chỉ hiện những người đã có tin nhắn.
- **Tạo channel:** chỉ khi **gửi tin nhắn đầu tiên** (`socket send_message` với `target_user_id` → `getOrCreateDM` + `ensureDMRequestOnSend`). `POST /channels/dm` (bấm "Nhắn tin") chỉ trả `channelId` nếu đã có DM có tin, ngược lại trả `null` để client mở khung chat ảo; `getAllChannelsFriends` / `getForwardTargets` chỉ trả DM có ít nhất 1 tin không phải CONFIG chưa xoá (`getForwardTargets` thêm giới hạn `NONE|ACCEPTED`, không forward vào DM chờ). Từ tin đầu, A (`NONE`) thấy channelDM, B (`PENDING`) thấy tin nhắn chờ. Chi tiết: `06-flow-A-B.md`.
- **Hiển thị phía nhận:** `GET /friends/channels` trả cả DM `PENDING` (chỉ ẩn `DECLINED`) kèm `dmRequestStatus` → `SidebarFriend` hiện nhãn **"Chờ"**, `DirectChat` hiện banner **Chấp nhận / Từ chối / Chặn**.
- **Chấp nhận = mở DM bình thường, KHÔNG auto-friend**: `PENDING → ACCEPTED` cho mình **và gỡ luôn `PENDING` của chiều còn lại** (2 bên cùng `ACCEPTED`, không bên nào kẹt banner chờ); nhãn/banner biến mất, tin cũ giữ nguyên; cạnh tên vẫn có nút **"Thêm bạn"** trên header (`GET /users/:userId/relation` → `POST /friends/add`).
- **Từ chối:** `DECLINED`, ẩn khỏi `/friends/channels` (và `/forward-targets`); phía gửi vẫn thấy tin, không báo rõ bị từ chối.
- **Chặn:** `POST /friends/block` (2 chiều), ẩn DM, chặn mọi tin mới.
- **Forward:** `/channels/forward-targets` vẫn chỉ trả `NONE | ACCEPTED` (không forward vào DM đang chờ/từ chối).

Phụ thuộc: làm sau Block (`getUserRelation`, `UserBlock`, `assertNotBlocked`).

## 2. Phase

| Phase | Nội dung | Trạng thái |
|---|---|---|
| 1 | Prisma `DMRequestStatus`, migration, backfill, `dmRequest.services`, `ensureDMRequestOnSend`, filter `/forward-targets` | xong |
| 2 | Socket `dm_request_received` / `dm_request_resolved`, Redis `unread:request:{userId}`, `useSocketDMRequest` | xong |
| 3 | `/friends/channels` trả `PENDING` + `dmRequestStatus`; nhãn "Chờ" trong `SidebarFriend`, banner action trong `DirectChat`, nút "Thêm bạn" | xong |
| 4 | `ProfileModal`: bạn bè (`ACCEPTED`) giữ nút "Nhắn tin" primary như cũ (dropdown chỉ Chặn/Bỏ chặn); các trạng thái còn lại gom "Nhắn tin" vào dropdown `...` cùng "Chặn"/"Bỏ chặn" | xong |
| 5 | Verify smoke + type-check + lint | xong |
