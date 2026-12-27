# Phase 2: Socket & unread

- Server emit `dm_request_received` (khi `NONE → PENDING`) tới **cả receiver lẫn sender** (kèm `actorId`): receiver hiện badge/banner "Chờ", sender refresh `friendsChannels` ngay khi tin đầu tạo DM mới (không cần F5); `dm_request_resolved` (accept/decline) tới actor + sender.
- Redis `unread:request:{userId}` (`incrementDMRequestUnread` / `getDMRequestUnread` / `resetDMRequestUnread`) tách khỏi unread channel thường; `acceptDMRequest` reset về 0.
- Client `useSocketFriend` (`invalidateFriends`) đồng bộ `["friends"]`, `["countStatusFriends"]`, `["infoUser"]`, `["userRelation"]` trên mọi `friend_request_*` (kể cả B chấp nhận kết bạn → A đổi "Hủy lời mời" thành ẩn nút ngay).
- Không còn badge `Inbox` riêng ở `SidebarFriend`: DM chờ hiện thẳng trong danh sách `Tin nhắn trực tiếp` với icon "Chờ".
