# Phase 3: Nhãn "Chờ" & banner action trong Tin nhắn trực tiếp

## 1. Sidebar (`SidebarFriend.tsx`)

- **Hai nguồn dữ liệu độc lập**:
  - Tab **"Tất cả" / "Đã gửi yêu cầu" / "Chờ xác nhận"** (`StatusUsers.tsx`) đọc `GET /friends` (bảng `Friend`) → phân biệt theo `Friend.status`.
  - **Sidebar "Tin nhắn trực tiếp"** + tab **"Online"** đọc `GET /friends/channels` → **chỉ trả DM có ít nhất 1 tin nhắn thực** (không CONFIG, chưa xoá) & `≠ DECLINED`, **không yêu cầu `Friend = ACCEPTED`**: A (`NONE`) thấy channelDM sau khi gửi tin, B (`PENDING`) thấy tin nhắn chờ với **icon `Inbox`** (tooltip "Tin nhắn chờ") + `PendingRequestBanner` (Chấp nhận / Từ chối / Chặn). Chưa gửi tin → chưa có channel → không hiện ở cả 2 bên.
- Nút kết bạn trên header `DirectChat` (`HeaderFriendAction`) dùng chung cache `["infoUser", userId]` (`userAPI.infoUserStatus`) để phân biệt chiều (vì `getUserRelation` trả `REQUEST_PENDING` cho cả 2 chiều):
  - `REQUEST_RECEIVED` → **Chấp nhận / Từ chối**
  - `REQUEST_SENT` → **Hủy lời mời**
  - `ACCEPTED` → ẩn; `STRANGER` → **Kết bạn**.
- **Tạo channel:** chỉ khi gửi **tin nhắn đầu tiên** (`send_message` + `target_user_id` → server `getOrCreateDM` + `ensureDMRequestOnSend`). `POST /channels/dm` chỉ tìm DM đã có tin, trả `null` nếu chưa; client mở khung chat ảo (`draftTargetUserId`) rồi ack `channelId` thật khi gửi tin đầu. `receive_message_global` + `dm_request_received` (emit cả 2 chiều) refresh `friendsChannels` → cả A lẫn B thấy DM (B kèm icon "Chờ").
- Không còn `modeListFriend.pending`, nút `ArrowLeft`, hay tab riêng.

## 2. Khung chat (`DirectChat.tsx` + `PendingRequestBanner.tsx`)

- Khi DM đang `PENDING` phía mình → **thay `Composer` bằng `PendingRequestBanner`** (chưa được nhắn cho tới khi chấp nhận):
  - **Chấp nhận**: `POST /channels/:channelId/request/accept` → `ACCEPTED`; socket `dm_request_resolved` invalidate `friendsChannels` → nhãn "Chờ" & banner mất, composer hiện ra.
  - **Từ chối**: `POST /channels/:channelId/request/decline` → `DECLINED`; về `modeListFriend.list`.
  - **Chặn** (Popconfirm): `POST /friends/block` → về `modeListFriend.list`; socket `friend_blocked` đồng bộ.
- Không invalidate tay: cả 3 action đều có socket đồng bộ sẵn.

## 3. State

- `channelStore.ts`: `modeListFriend = "list" | "chat"` (bỏ `"pending"`).
- Không `requestStore`, không query `dmRequests` ở client, không mockData.

## 4. Định nghĩa hoàn thành

- [x] Icon "Tin nhắn chờ" trên DM `PENDING` trong `Tin nhắn trực tiếp`.
- [x] Nút "Kết bạn" / "Hủy lời mời" cạnh tên trên header chat.
- [x] Banner Chấp nhận / Từ chối / Chặn trong khung chat.
- [x] Nút "Thêm bạn" sau khi chấp nhận (chưa kết bạn).
- [x] `tsc` + `eslint` pass.
