# Block - Phase 2: Guard trên các entry point

> Repo: `server`. Kết quả: block có hiệu lực thật ở mọi đường gửi tin/nhìn thấy nhau, không chỉ ẩn nút.

---

## 1. Nguyên tắc

Dùng `isBlockedBetween` / `assertNotBlocked` từ `relation.services.ts` ở các nơi quyết định "A có tương tác được với B không". `assertNotBlocked` là helper dùng chung; không copy điều kiện block rải rác. (`getUserRelation` phục vụ API trả UI; guard dùng helper chuyên block.)

## 2. Các entry point phải chặn

| Nơi | File | Hành vi khi bị block |
|---|---|---|
| Gửi tin socket DM | `socket/socket.ts` `send_message` → trước `handleSendMessage` | Bỏ qua (return) hoặc emit lỗi trung tính; chỉ áp dụng channel type DM |
| Tạo/lấy DM channel | `getOrCreateDM` (nền tảng chung) | Không tạo mới khi bị block |
| Kết bạn / accept / reject | `friend.services.ts` | A bị B chặn thì không nhận request; không accept |
| Mời vào kênh | `getFriendsToInvite` / `inviteUserToChannel` | Loại khỏi list + chặn server |
| Forward targets | `getForwardTargets` (feature forward) | Bỏ bạn bè bị block 2 chiều |
| Search user / gợi ý bạn bè | `search.services.ts` | Ẩn người bị block |
| Xem profile người bị block | API profile | Ẩn thông tin nhạy cảm hoặc trả trạng thái hạn chế |

## 3. Channel workspace

Block là quan hệ user-user. Trong **channel chung của workspace** (group), A và B vẫn cùng thấy tin của nhau - giống Slack/Discord: block không ẩn tin trong group channel.

- v1: block chỉ áp dụng DM + các luồng "chọn người" (invite, forward, friend request).
- (Tương lai) ẩn tin của người bị block trong group channel - ngoài phạm vi.

Chốt điều này trong docs để không ai hiểu nhầm block = ẩn tất cả.

## 4. Lỗi trả về

- UI: báo "Không thể nhắn tin cho người này" (không nói "bạn đã bị chặn").
- HTTP 403 với message trung tính.
- Không phân biệt "A chặn B" và "B chặn A" ở response.

## 5. Định nghĩa hoàn thành

- [x] `send_message` vào DM bị block → server từ chối (silent drop; đã smoke test bằng script gọi `isDmBlocked`).
- [x] List invite/search không còn người bị block (2 chiều). Forward targets: **chưa có** (feature forward chưa implement).
- [x] Group channel không bị ảnh hưởng (đúng chủ đích; `isDmBlocked` return false ngay khi channel không phải DM).
- [x] Không có entry point nào gửi được tin DM khi bị block (`send_message` + `send_gif` đều guard).
- [x] tsc + eslint pass.

- [x] `rejectFriend` cũng đã gọi `assertNotBlocked`. `requestJoinChannel` **không guard**: đây là luồng xin vào channel công khai, không có target user và docs đã chốt block không ảnh hưởng group channel.
