# Phase 1: Schema, migration, backfill & service

> Đã hoàn thành. Chi tiết code nằm ở `server/`.

- `server/prisma/schema.prisma`: `enum DMRequestStatus { NONE PENDING ACCEPTED DECLINED }`, `ChannelMember.dmRequestStatus @default(NONE) @map("dm_request_status")`, index `[userId, dmRequestStatus]`.
- `server/prisma/migrations/20261226_add_dm_request_status/migration.sql`.
- `server/scripts/backfill-dm-request-status.ts`: DM → `ACCEPTED`, group → `NONE` (đã chạy: 20 DM / 215 group).
- `server/src/services/dmRequest.services.ts`:
  - `ensureDMRequestOnSend(senderId, receiverId)`: gọi `getOrCreateDM`, nếu chưa friend & receiver `NONE` → `PENDING` + emit `dm_request_received`.
  - `acceptDMRequest`: `PENDING → ACCEPTED` cho mình + `updateMany` gỡ `PENDING` chiều còn lại trong transaction; `declineDMRequest`: `PENDING → DECLINED`, reset unread request.
  - `getDMRequests`, `getDMRequestCount`, `getDMRequestDetail`, `getDMRequestSenderId`.
- `server/src/socket/utils.ts`: `handleSendMessage` gọi `ensureDMRequestOnSend`, bỏ increment unread channel thường khi receiver đang `PENDING`/`DECLINED`.
- `server/src/services/channel.services.ts` (`getForwardTargets`): chỉ trả DM `NONE | ACCEPTED`.
- `server/src/services/friend.services.ts` (`getAllChannelsFriends`): trả DM `!= DECLINED` (kể cả `PENDING`) + field `dmRequestStatus`.
- `server/src/controllers/channel.controller.ts`: `GET /channels/requests/count`, `GET /channels/requests`, `GET /channels/:channelId/request`, `POST /channels/:channelId/request/accept|decline` (emit `dm_request_resolved`).

Client giữ lại các API này trong `src/apis/channel.api.ts` để dùng cho banner; UI không còn gọi `GET /channels/requests` nữa.
