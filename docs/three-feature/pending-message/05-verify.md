# Phase 5: Kiểm thử & edge case

## 1. Chuẩn bị

- A (người nhận), B (người lạ gửi), chưa friend, chưa block, chưa có DM.

## 2. Checklist

- [x] B bấm "Nhắn tin" từ profile A → `POST /channels/dm` tạo DM (`NONE/NONE`), mở chat phía B.
- [x] B gửi tin đầu → `ensureDMRequestOnSend` set `A.dmRequestStatus = PENDING`, emit `dm_request_received`; A thấy DM với nhãn "Chờ" trong `Tin nhắn trực tiếp` + banneraction trong chat; unread chat chính không tăng.
- [x] B gửi tiếp → cùng DM, không tạo request mới.
- [x] A **Chấp nhận** → `ACCEPTED`, nhãn "Chờ" & banner mất, tin cũ còn, **không có Friend mới** → có nút "Thêm bạn".
- [x] A **Từ chối** → `DECLINED`, DM biến mất khỏi `/friends/channels`, B vẫn thấy tin đã gửi.
- [x] A **Chặn** (banner hoặc `...` profile) → 2-way block, B không gửi thêm được.
- [x] Smoke test `server/scripts/smoke-dm-request.ts`: 5/5 bước pass (`PENDING → accept → friendCreated=false → cleanup`).
- [x] `tsc --noEmit` (client + server) + `eslint` pass.

## 3. Edge case

| Case | Kỳ vọng |
|---|---|
| Cả 2 gửi trước khi accept | Mỗi bên có `dmRequestStatus` riêng; accept 1 bên → **cả 2 về `ACCEPTED`**, không bên nào kẹt banner |
| A chặn B khi đang chờ | DM ẩn, B không gửi thêm |
| A bỏ chặn B | Request cũ không hồi sinh |
| B thu hồi tin | DM chờ vẫn còn, preview "Tin nhắn đã thu hồi" |
| Forward tới B đang PENDING | `/forward-targets` không trả DM chờ |
