# Flow tương tác A ↔ B: A nhắn tin chờ cho B

> Quy tắc chốt: **kết bạn không tạo DM, bấm "Nhắn tin" cũng chưa tạo DM**;
> **channel DM chỉ được tạo khi A gửi tin nhắn đầu tiên**. Từ lúc đó B thấy
> "Tin nhắn chờ" và chỉ được nhắn lại sau khi **Chấp nhận**.

---

## 1. Nguyên tắc chốt

| Quy tắc | Diễn giải |
|---|---|
| Không tạo DM sẵn | `acceptFriend` **không** gọi `getOrCreateDM`; `POST /channels/dm` (nút "Nhắn tin") chỉ trả về channel **nếu đã có tin**, ngược lại trả `channelId: null` + `draftTargetUserId`. |
| Có tin mới có channel | `GET /friends/channels` và `/channels/forward-targets` chỉ trả DM có **ít nhất 1 `Message` không CONFIG, chưa xoá**. Không yêu cầu `Friend = ACCEPTED`: A (`NONE`) thấy channelDM, B (`PENDING`) thấy tin nhắn chờ. |
| 1 channel DM / cặp | `getOrCreateDM(A, B)` tạo tối đa 1 channel (kèm 2 `ChannelMember`, `dmRequestStatus = NONE`). |
| Trạng thái chờ nằm ở người nhận | A (sender) `NONE`, B (receiver) `PENDING`. Mỗi bên có cờ riêng; accept của một bên gỡ `PENDING` của cả 2. |
| Chấp nhận DM ≠ kết bạn | `acceptDMRequest` chỉ đổi `dmRequestStatus`, **không** tạo row `Friend`; cạnh tên vẫn có nút "Kết bạn". |
| Từ chối = ẩn phía mình | `PENDING → DECLINED`: DM biến mất khỏi `/friends/channels` của B, A vẫn thấy tin đã gửi & gửi tiếp được; không xoá channel/message. Khi 2 bên sau đó kết bạn, `acceptFriend` reset cờ về `ACCEPTED` → B thấy lại channel + lịch sử. |

---

## 2. Luồng từng bước (A = người gửi, B = người nhận)

### Bước 0 — Kết bạn (nếu có)
`POST /friends/accept` → `Friend.status = ACCEPTED`. **Không** gọi `getOrCreateDM`.
Sidebar "Tin nhắn trực tiếp" của cả 2 vẫn không đổi cho tới khi có tin đầu.
Nếu trước đó đã có DM bị một bên `DECLINED` (đã từ chối tin nhắn chờ), `acceptFriend`
reset `dmRequestStatus` của 2 `ChannelMember` về `ACCEPTED` → bên từ chối thấy lại
đúng channel cũ + toàn bộ lịch sử (kể cả tin gửi lúc đã từ chối); không tạo channel mới.

### Bước 1 — A bấm "Nhắn tin" (ProfileModal / dropdown `...`)
`ProfileModal.handleOpenMessage` → `POST /channels/dm { userId: B }`:
- **Đã có DM có tin** → trả `channelId` thật → `chooseChannelFriend(channelId, name, chat)` mở `DirectChat` bình thường.
- **Chưa có DM (hoặc channel rỗng)** → trả `channelId: null` → `chooseChannelFriend("", name, chat, B)` lưu `draftTargetUserId = B` → mở `DirectChat` dạng **khung chat ảo** (chưa có `channelDetail`, chưa có tin, `Composer` vẫn nhập được).

`ProfileModal` invalidate `["friendsChannels"]` (phòng trường hợp channel đã có tin từ trước).

### Bước 2 — A gửi tin đầu tiên
`Composer` emit `send_message` với `target_user_id: B` (khi `channelId === ""`).
Server `socket.ts` → `handleSendMessage`:
1. `getOrCreateDM(A, B)` → tạo `Channel` + 2 `ChannelMember` (`NONE`, `NONE`) nếu chưa có.
2. `ensureDMRequestOnSend(A, B)` → nếu chưa là friend & `B.dmRequestStatus === NONE`: set **`B = PENDING`**, `A = NONE`, increment `unread:request:B`, emit `dm_request_received` (kèm `channelId`, `actorId`, `sender`, `lastMessage`, `count`) tới **cả A lẫn B**.
3. Insert `Message` đầu tiên, join `channel:{id}`, emit `receive_message` vào room channel, `receive_message_global` tới room `user:{A}` & `user:{B}`.
4. `ack({ ok: true, message, channelId })` → A gọi `chooseChannelFriend(channelId, name, chat)` + `useChannelSocket` join room thật.

### Bước 3 — UI 2 phía sau tin đầu

| | A (sender, `NONE`) | B (receiver, `PENDING`) |
|---|---|---|
| `SidebarFriend` | Item DM mới (preview tin A vừa gửi), **không** icon "Chờ" | Item DM mới với **icon `Inbox`** (tooltip "Tin nhắn chờ") |
| `DirectChat` | `Composer` bình thường, gửi tiếp được | **Thay `Composer` bằng `PendingRequestBanner`** (chưa nhắn được) |
| `PendingRequestBanner` | — | `Chấp nhận` / `Từ chối` / `Chặn` (Popconfirm) |
| Header cạnh tên | `HeaderFriendAction`: `Kết bạn` / `Hủy lời mời` (nếu chưa friend) | `HeaderFriendAction`: `Chấp nhận` / `Từ chối` lời mời kết bạn (nếu có) |
| Unread | A tự chốt read state, badge = 0 | `unread:request:B` tăng; **unread channel thường không tăng** |

### Bước 4 — B xử lý

| Action | Server | Kết quả A | Kết quả B |
|---|---|---|---|
| **Chấp nhận** | `POST /channels/:id/request/accept` → `B = ACCEPTED` + `updateMany` gỡ `PENDING` chiều ngược (nếu có) → `dm_request_resolved` | Icon/banner chờ biến mất, vẫn nhắn bình thường (không kẹt banner) | Icon/banner mất, `Composer` hiện ra, tin cũ giữ nguyên; **không tự kết bạn** → header vẫn nút "Thêm bạn" |
| **Từ chối** | `POST /channels/:id/request/decline` → `B = DECLINED` → `dm_request_resolved` | Vẫn thấy channel + tin đã gửi | DM ẩn khỏi sidebar & banner; không xoá tin |
| **Chặn** | `POST /friends/block` (2 chiều) → `friend_blocked` | DM ẩn, không gửi thêm được | DM ẩn |

### Bước 5 — Đồng bộ socket tóm tắt

| Event | Emit tới | Client xử lý |
|---|---|---|
| `dm_request_received` | Cả A + B (`actorId` phân biệt chiều) | `useSocketDMRequest` invalidate `["friendsChannels"]` |
| `receive_message_global` | Cả A + B (room `user:{id}`) | `useSocketMessage` → `setPreviewFromMessage` + invalidate `["friendsChannels"]` |
| `dm_request_resolved` | Cả A + B | `useSocketDMRequest` invalidate `["friendsChannels"]` |
| `friend_request_*` / `friend_blocked` | Các bên liên quan | `useSocketFriend.invalidateFriends()` invalidate `["friends", "countStatusFriends", "infoUser", "userRelation", "friendsChannels"]` |

---

## 3. ProfileModal — bảng trạng thái nút (chốt cuối)

| `friendStatus` | Hàng action chính | Dropdown `...` |
|---|---|---|
| `ACCEPTED` (bạn bè) | **Nhắn tin** (primary, như cũ) | Chặn / Bỏ chặn |
| `REQUESTED` (đã gửi lời mời) | Hủy lời mời | Nhắn tin + Chặn |
| `RECEIVED` (Chấp nhận / Từ chối) | Chấp nhận · Từ chối | Nhắn tin + Chặn |
| `STRANGER` | Kết bạn | Nhắn tin + Chặn |

("Nhắn tin" trong dropdown bị ẩn nếu `isBlockedMe`.)

---

## 4. Điểm cần lưu ý khi triển khai Hướng 1

- `channelStore.draftTargetUserId` chỉ tồn tại trong phiên mở khung chat ảo; reset về `""` ngay khi có `channelId` thật (`chooseChannelFriend`).
- `useChannelSocket` chỉ emit `join_channel` khi `channelId` khác rỗng → tự join đúng room sau khi ack có `channelId`.
- Mọi nơi gọi `chooseChannelFriend` khác (SidebarFriend, ForwardMessageModal) vẫn truyền `channelId` thật như cũ.
- Server cần **restart** sau khi đổi `socket.ts` / `friend.services.ts` / `dmRequest.services.ts`.
