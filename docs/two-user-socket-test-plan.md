# Master test plan: User A ↔ User B (2 browser, socket)

> Mục tiêu: kiểm thử end-to-end các tương tác DM giữa hai user trên hai browser profile riêng, ưu tiên socket/realtime, sau đó reload để xác nhận state được lưu.
>
> Đây là checklist master cho luồng A↔B. Nếu checklist cũ mô tả block làm ẩn DM, áp dụng expected behavior mới tại Phase 6: **block không ẩn hoặc xóa channel DM**.

## Quy ước

- Browser A đăng nhập user A; Browser B đăng nhập user B. Cả hai truy cập cùng `http://localhost:5173` nhưng dùng **hai browser profile/context riêng** để không dùng chung token/localStorage.
- Dùng test accounts riêng; ghi username/userId, không ghi password vào log hoặc tài liệu.
- Ký hiệu: `A→B` là A thao tác/gửi cho B; `B→A` là chiều ngược. Mỗi case có thể đảo chiều để kiểm tra symmetry.
- “Realtime pass” nghĩa là browser nhận thay đổi khi không F5. Chỉ reload ở bước persistence được ghi rõ.
- Với mỗi case ghi: ID, kết quả `PASS/FAIL/BLOCKED`, channelId, event (nếu quan sát được), console/network error và ảnh chụp hai phía.
- Không reset DB hoặc xóa dữ liệu dùng chung ngoài quy trình test đã thống nhất. Ưu tiên cặp user sạch; nếu reuse A/B thì ghi rõ state ban đầu.

### Event names cần quan sát

| Luồng                          | Client → server / server → client                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Tin thường / file / GIF        | `send_message`, `send_gif`; `receive_message`, `receive_message_global`, `receive_attachments`          |
| Đọc tin                        | `mark_read`; `channel_read`, `channel_unread`                                                           |
| Friend request                 | `friend_request_sent`, `friend_request_received`, `friend_request_resolved`, `friend_request_withdrawn` |
| Tin nhắn chờ                   | `dm_request_received`, `dm_request_resolved`                                                            |
| Edit / recall / reaction / pin | `message_edited`, `message_recalled`, `message_reaction_updated`, `channel_pin_updated`                 |
| Block / unblock / clear DM     | `friend_blocked`, `friend_unblocked`, `channel_cleared`                                                 |

## Phase 0 — Setup và baseline

- [ ] **SET-01** Mở hai browser profile độc lập cùng origin; A và B vẫn đăng nhập khác nhau sau khi đổi tab qua lại.
- [ ] **SET-02** Xác nhận socket `connected` ở cả hai browser trước khi đánh giá case realtime; nếu socket chưa kết nối thì ghi `BLOCKED`, không tính là tính năng fail.
- [ ] **SET-03** Chọn trạng thái baseline cần cho từng phase: stranger/no DM, friend/no DM, friend/DM có tin, DM `PENDING`, DM `DECLINED`, block một chiều, block hai chiều.
- [ ] **SET-04** Trước mỗi phase ghi relation hai chiều, friend request status/count, channelId, `dmRequestStatus` mỗi phía, last message, unread và block list.
- [ ] **SET-05** Gửi một tin baseline A→B và B→A; xác nhận hai phía đang xem đúng cùng một channelId, không tạo hai DM cho một cặp.

## Phase 1 — Kết bạn và lời mời

| ID        | Thao tác                                                 | Kỳ vọng A/B và socket                                                                                                                               |
| --------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **FR-01** | A gửi friend request B khi stranger; không reload        | B nhận request/toast và request xuất hiện trong “Chờ xác nhận”; `friend_request_received`. A thấy “Đã gửi yêu cầu”; `friend_request_sent`.          |
| **FR-02** | B accept request của A                                   | Hai phía thành bạn; request count giảm; `friend_request_resolved`. Không tự tạo DM/channel nếu chưa từng gửi tin.                                   |
| **FR-03** | B gửi request ngược cho A trên cặp sạch; A reject        | A thấy request, reject làm request biến mất ở cả hai phía; `friend_request_resolved`/`friend_request_withdrawn` theo server flow. Không tạo DM.     |
| **FR-04** | A gửi request rồi bấm “Hủy lời mời” (toggle `addFriend`) | Request bị xóa, notification/request list phía B được gỡ; hai phía không còn request pending.                                                       |
| **FR-05** | A và B gửi request gần đồng thời                         | Không tạo duplicate row hoặc count sai; UI cuối phản ánh một trạng thái hợp lệ, không còn nút accept/cancel mâu thuẫn. Ghi rõ request nào được giữ. |
| **FR-06** | B accept/reject/cancel khi một browser đang ở trang khác | Browser còn lại nhận socket update đúng, không cần F5; sau F5 trạng thái vẫn giống server.                                                          |
| **FR-07** | Reload cả hai sau accept/reject/cancel                   | Friend list, request list, count và notification không hồi sinh state cũ.                                                                           |

## Phase 2 — Tạo DM và tin nhắn chờ

| ID        | Thao tác                                                          | Kỳ vọng A/B và socket                                                                                                                                                                   |
| --------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **DM-01** | A mở “Nhắn tin” với B nhưng chưa gửi                              | Nếu cặp chưa có DM có tin, không tạo channel rỗng; khung chat draft có thể mở nhưng sidebar chưa có row.                                                                                |
| **DM-02** | A gửi tin đầu cho B khi chưa là bạn                               | Chỉ một DM channel được tạo; A thấy preview/tin; B thấy channel cùng icon chờ và `PendingRequestBanner`. `dm_request_received` tới hai phía, `receive_message_global` cập nhật sidebar. |
| **DM-03** | A gửi thêm 2 tin khi B chưa quyết định                            | Không tạo channel/request thứ hai; message order và preview đúng; B vẫn không có composer gửi lại.                                                                                      |
| **DM-04** | B mở pending DM trước khi accept                                  | B đọc được lịch sử nhưng composer bị thay bằng banner; không gửi được tin từ UI.                                                                                                        |
| **DM-05** | B accept pending DM                                               | Banner/icon chờ mất, composer bật ở hai phía; lịch sử giữ nguyên; accept DM **không** tự kết bạn. `dm_request_resolved`.                                                                |
| **DM-06** | B reject pending DM                                               | DM ẩn khỏi list của B theo trạng thái `DECLINED`; A vẫn giữ lịch sử/channel phía A. Không xóa message/channel ở DB.                                                                     |
| **DM-07** | Sau reject, A gửi tiếp                                            | A gửi được; B không thấy nội dung mới và DM request/unread badge của B không tăng. Reload B vẫn không thấy DM; reload A vẫn có history.                                                 |
| **DM-08** | Đảo chiều: B gửi tin đầu cho A khi stranger                       | A là người nhận pending; hành vi hoàn toàn đối xứng với DM-02..07.                                                                                                                      |
| **DM-09** | A→B gửi tin nhắn chờ trước, sau đó mới tạo/accept friend request  | Khi hai quan hệ được chấp nhận, request friend và DM state không kẹt; tin cũ còn, composer trở về trạng thái bình thường theo policy.                                                   |
| **DM-10** | Cả A và B gửi tin đầu gần đồng thời khi chưa friend               | Tối đa một channel cho cặp; hai message không mất/nhân đôi; không có hai banner hoặc hai request counter cho cùng một channel.                                                          |
| **DM-11** | A mở pending DM ở hai tab của chính A; accept/reject ở một tab    | Tab còn lại cập nhật banner, sidebar và request count qua socket; không phải F5.                                                                                                        |
| **DM-12** | Auxiliary C gửi request thứ hai cho A (chỉ dùng để tạo count > 1) | Badge đếm đúng số pending channel; accept/reject từng request chỉ giảm đúng một đơn vị. Case này cần user phụ, không thay thế luồng A↔B.                                                |

## Phase 3 — Tin thường, unread/read, attachment và GIF

| ID         | Thao tác                                           | Kỳ vọng A/B và socket                                                                                                          |
| ---------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **MSG-01** | A gửi text khi B đang mở đúng DM                   | B thấy đúng một tin ngay; `receive_message`; A nhận ack thành công; không cần reload.                                          |
| **MSG-02** | A gửi text khi B đang ở trang khác                 | Sidebar/preview của B cập nhật qua `receive_message_global`; thứ tự DM theo tin mới nhất.                                      |
| **MSG-03** | Đảo chiều B→A                                      | Cùng kỳ vọng, sender/receiver không bị đảo; không tạo channel mới.                                                             |
| **MSG-04** | B đang offline hoặc socket mất rồi A gửi           | A có kết quả ack/error rõ; reconnect B fetch được tin đã lưu, không mất/nhân đôi. Ghi riêng socket offline và persistence.     |
| **MSG-05** | B nhận tin khi chat không mở                       | Unread của B tăng đúng; unread A không tăng cho tin do A tự gửi. Quan sát `channel_unread`.                                    |
| **MSG-06** | B mở conversation/đọc tới tin mới nhất             | Unread B về 0 và được đồng bộ tab B khác qua `mark_read` → `channel_read`; `lastReadMessageId` không lùi.                      |
| **MSG-07** | Tin mới tới khi B đang mở chat                     | Tin được mark-read sau khi nhận/đọc; không để badge stale ở sidebar hoặc tab khác.                                             |
| **MSG-08** | A gửi image/file đính kèm hợp lệ                   | B thấy file/preview đúng, có thể mở/tải theo policy; `receive_attachments` hoặc message payload cập nhật; reload vẫn giữ file. |
| **MSG-09** | Gửi file sai loại/quá giới hạn/mất mạng khi upload | Không tạo message rỗng; lỗi hiển thị rõ; retry không nhân đôi attachment/message.                                              |
| **MSG-10** | A gửi GIF                                          | B thấy GIF đúng URL/type; reload vẫn render; không biến thành text/file sai type.                                              |
| **MSG-11** | Double-click nút gửi hoặc forward/send bị latency  | Chỉ một message persisted; preview, unread và event không nhân đôi.                                                            |

## Phase 4 — Reply, edit, recall/delete, reaction và pin

| ID         | Thao tác                                                                   | Kỳ vọng A/B và socket                                                                                         |
| ---------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **ACT-01** | A reply tin của B, rồi B reply tin của A                                   | Reply preview đúng message/user; B/A nhận realtime; reload giữ `replyTo`.                                     |
| **ACT-02** | A hủy draft reply bằng X/Escape hoặc đổi channel                           | Chỉ hủy reply target; nội dung draft giữ đúng theo UX; không tạo message.                                     |
| **ACT-03** | Tin gốc bị recall trong lúc reply đang soạn                                | Preview chuyển sang “Tin nhắn gốc đã bị xóa” hoặc draft reply bị gỡ theo implementation; không crash/500.     |
| **ACT-04** | A sửa tin do A gửi                                                         | A thấy nội dung mới; B nhận `message_edited` ngay; sidebar preview cập nhật; reload giữ nội dung.             |
| **ACT-05** | B thử sửa tin do A gửi, tin CONFIG, tin đã recall hoặc message sai channel | Server từ chối đúng status; không thay dữ liệu ở hai phía.                                                    |
| **ACT-06** | A recall tin của A                                                         | B nhận `message_recalled`; nội dung cũ bị thay/ẩn theo UI, reply preview cập nhật; reload không phục hồi tin. |
| **ACT-07** | B thử recall tin của A                                                     | Không được phép; UI/API không làm biến mất tin ở A.                                                           |
| **ACT-08** | A react tin B; B react cùng emoji và thêm emoji khác                       | Hai phía thấy count/user state đúng qua `message_reaction_updated`; không nhân đôi khi react lặp.             |
| **ACT-09** | A gỡ reaction của A; thử gỡ reaction của B                                 | Chỉ reaction của người thao tác bị gỡ; B vẫn giữ reaction riêng.                                              |
| **ACT-10** | A pin/unpin message; B đang mở cùng DM                                     | Thanh pin, icon pin và system log đồng bộ qua `channel_pin_updated`; reload panel pinned đúng.                |
| **ACT-11** | Edit/recall/react/pin xảy ra ở tab A2 của cùng user                        | Tab A1 và browser B nhận đúng event; event cũ không làm hiện lại message đã clear/recall.                     |
| **ACT-12** | Các action trên message đã clear khỏi lịch sử riêng của A                  | Không rò message cũ qua reply preview/pinned/attachment; behavior đúng mốc clear.                             |

## Phase 5 — Chuyển tiếp tin nhắn

| ID         | Thao tác                                                               | Kỳ vọng A/B và socket                                                                                               |
| ---------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **FWD-01** | A forward text từ source đã chuẩn bị tới DM B                          | Chỉ gửi một bản mới tới B; B nhận realtime; source message không đổi; sidebar B cập nhật.                           |
| **FWD-02** | B forward ngược cho A                                                  | Hành vi đối xứng; đúng sender, content/type và channel đích.                                                        |
| **FWD-03** | Forward emoji/GIF/file                                                 | Message type/attachment được giữ theo policy; link/file hợp lệ; không thành tin rỗng.                               |
| **FWD-04** | Forward khi DM đích đang PENDING                                       | Badge/request giữ đúng; người nhận vẫn chỉ được gửi lại sau khi accept; không bypass pending guard.                 |
| **FWD-05** | Forward khi target bị block                                            | Target không khả dụng hoặc server từ chối race; không có tin mới/unread ở phía nhận.                                |
| **FWD-06** | Double-click item, mất mạng, target/source thay đổi giữa modal và send | Không nhân đôi; lỗi không điều hướng nhầm; modal cho retry hoặc báo rõ.                                             |
| **FWD-07** | Forward vào chính DM đang mở và forward message đã recall/CONFIG       | Kết quả theo rule hiện hành; tin CONFIG/recall không được forward nếu UI đã ẩn action. Ghi rõ nếu policy chưa chốt. |

## Phase 6 — Block/unblock, vẫn giữ channel DM

> Expected behavior mới: block là guard liên lạc, **không ẩn hoặc xóa DM channel/history khỏi SidebarFriend**. Chỉ DM `DECLINED` mới tiếp tục bị ẩn theo trạng thái request của user.

| ID         | Thao tác                                                                        | Kỳ vọng A/B và socket                                                                                                                                                                   |
| ---------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **BLK-01** | A block B khi hai người là bạn và đã có DM                                      | Channel vẫn hiện ở sidebar cả hai; mở được history; B không gửi tin mới; A thấy trạng thái có thể unblock, B thấy banner trung tính. `friend_blocked` invalidate relation/channel list. |
| **BLK-02** | A block B khi chưa friend nhưng đã có pending DM                                | Channel/history vẫn hiện ở cả hai sidebar; không xóa request/history; không cho gửi thêm; không tự accept/reject request.                                                               |
| **BLK-03** | A block B từ ProfileModal và xác nhận trong confirm                             | Có success toast; relation/block list cập nhật; channel vẫn hiện. Phân biệt mở confirm với API đã thành công.                                                                           |
| **BLK-04** | Block ngay từ `PendingRequestBanner` (nếu action có trong UI)                   | Block được lưu, banner/request chuyển theo policy, channel vẫn còn. Nếu không có nút Chặn, ghi UI gap; test ProfileModal như đường thay thế nhưng không đánh dấu case banner pass.      |
| **BLK-05** | B cố gửi text/GIF/forward tới A khi A đã block B                                | Server từ chối; không có message/unread/preview mới ở A; UI lỗi trung tính, không lộ chiều block.                                                                                       |
| **BLK-06** | A block B; B thử friend request/accept/reject hoặc DM mới                       | Server guard từ chối theo policy; không tạo notification/request mới hoặc thay đổi relation trái phép.                                                                                  |
| **BLK-07** | A unblock từ ProfileModal; sau đó unblock từ Cài đặt tài khoản → Danh sách chặn | Mỗi đường xóa đúng block do chính A tạo; `friend_unblocked` cập nhật cả hai browser; channel vẫn hiện xuyên suốt.                                                                       |
| **BLK-08** | A block B, B cũng block A, rồi mỗi bên unblock riêng                            | Sau unblock một chiều, chiều block còn lại vẫn chặn gửi; channel vẫn hiện. Chỉ sau khi cả hai bỏ block mới gửi được hai chiều.                                                          |
| **BLK-09** | Block khi friend request đang PENDING                                           | Hai phía không accept/gửi request mới khi block; xác minh notification không stale. Sau unblock, trạng thái request theo DB/UI đã chốt; không tạo request duplicate.                    |
| **BLK-10** | A block B rồi F5 cả hai                                                         | Channel/history vẫn hiện; relation/actions và send guard vẫn đúng sau reload.                                                                                                           |
| **BLK-11** | A/B đang mở DM ở hai browser rồi một bên block                                  | Bên kia cập nhật composer/banner qua socket ngay; thử gửi sau event không lọt. Browser khác không bị logout hoặc mất channel.                                                           |
| **BLK-12** | Edit/retract/reaction trên tin cũ trong lúc block                               | **Policy cần chốt riêng**: block chắc chắn cấm tin/forward mới; xác định có cấm reaction/edit/recall trên history hay không trước khi chấm pass/fail.                                   |

## Phase 7 — Xóa cuộc trò chuyện, notifications và persistence

| ID         | Thao tác                                                    | Kỳ vọng A/B và socket                                                                                              |
| ---------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **CLR-01** | A chọn “Xóa cuộc trò chuyện” với B                          | Chỉ lịch sử phía A bị clear tới `clearedUpToMessageId`; channel row vẫn hiện, B giữ nguyên history; A unread về 0. |
| **CLR-02** | A có tab A1/A2 mở cùng DM rồi clear ở A1                    | A2 trống qua `channel_cleared`; B không bị clear và không nhận event dành riêng A.                                 |
| **CLR-03** | Sau clear, B gửi tin mới                                    | A chỉ thấy tin mới hơn mốc clear; B vẫn thấy history cũ + tin mới; unread A tăng đúng.                             |
| **CLR-04** | A gửi tin sau clear                                         | Hai phía nhận tin mới; A history bắt đầu từ sau mốc; channelId không đổi.                                          |
| **CLR-05** | Clear lần nữa khi không có tin mới                          | Idempotent; không lỗi, không lộ lại message cũ; badge không âm/sai.                                                |
| **CLR-06** | Có reply/pin/attachment trước mốc clear rồi A mở các panel  | A không thấy nội dung cũ qua reply preview/pin/file; B vẫn thấy.                                                   |
| **NTF-01** | Friend request/DM request notification đến B rồi B đọc/đóng | Mark read chỉ ảnh hưởng notification tương ứng; badge notification và badge DM request không bị trộn.              |
| **NTF-02** | A hủy friend request khi notification còn unread            | Notification của B bị gỡ/đánh dấu đúng theo event; reload không hồi sinh.                                          |
| **NTF-03** | Accept/decline pending DM với nhiều request                 | Chỉ request được xử lý bị gỡ; count/request unread giảm đúng, request khác còn nguyên.                             |

## Phase 8 — Socket resilience, races và regression

| ID          | Thao tác                                                                                        | Kỳ vọng A/B và socket                                                                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SOCK-01** | Để A ở channel khác, B gửi message                                                              | `receive_message_global` cập nhật sidebar/preview của A; mở chat sau đó fetch đúng lịch sử.                                                              |
| **SOCK-02** | A/B cùng mở một DM trong hai browser; gửi tin hai chiều nhanh                                   | Order theo server/createdAt ổn định; không duplicate; read/unread không lùi.                                                                             |
| **SOCK-03** | Ngắt socket một browser, gửi message/action từ bên kia, reconnect                               | UI catch-up từ API; không mất message hoặc phát event hai lần; kiểm tra connection trước khi kết luận.                                                   |
| **SOCK-04** | Reload A hoặc B sau từng trạng thái: friend, pending, accepted, declined, block, unblock, clear | UI khớp server/DB; không hồi sinh notification, banner hoặc message đã ẩn.                                                                               |
| **SOCK-05** | A nhận tin và mark-read trong lúc B gửi thêm tin                                                | `lastReadMessageId` chỉ tiến lên; tin sau mốc vẫn unread; `channel_read` không xóa unread mới hơn.                                                       |
| **SOCK-06** | Accept DM race với tin mới; block race với send; clear race với send                            | Không tạo hai channel; guard server là nguồn cuối; ghi rõ tin commit trước/sau thao tác và mốc đọc/clear.                                                |
| **SOCK-07** | Mở nhiều tab cùng một user (không phải hai user)                                                | Tất cả tab cùng user nhận event/state; không echo duplicate, không phát sinh unread của tin tự gửi.                                                      |
| **SOCK-08** | Quan sát console/network cho toàn phase                                                         | Không có unhandled rejection, duplicate listener, reconnect loop hoặc `Maximum update depth exceeded`; asset lỗi được phân biệt khỏi socket/API failure. |

## Các điểm ngoài phạm vi / cần quyết định

- Typing indicator chưa thấy event client/server tương ứng trong event map hiện tại; không chấm là regression cho tới khi feature tồn tại.
- Presence/online status hiện có UI state riêng; chỉ thêm thành phase nếu socket presence được chốt và có event contract.
- Cần chốt riêng việc block ảnh hưởng reaction/edit/recall trên tin cũ (BLK-12).
- Test “badge > 1 pending DM” cần user phụ C; mọi case còn lại giữ A/B là hai actor chính.
- Browser test trước đây có `WebSocket ... closed before connection is established`, emoji CDN `ERR_BLOCKED_BY_RESPONSE.NotSameOrigin` và thao tác click confirm lồng modal bị intercept. Ghi các vấn đề này là environment/UI blocker riêng, không quy thành lỗi nghiệp vụ nếu API/event chưa được xác minh.

## Báo cáo mỗi lần chạy

```text
Ngày/build:
Browser A / userId:
Browser B / userId:
Backend + socket connected: yes/no
Phase / case IDs:
Kết quả: PASS / FAIL / BLOCKED
Event quan sát được:
ChannelId / messageId:
Reload persistence:
Console/network:
DB/API verification:
Ghi chú và bước tái hiện:
```
