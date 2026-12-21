# Tin nhắn chờ - Phase 3: UI tab trong Friends (Channel → Member → Tin nhắn)

> Repo: `client`. Kết quả: trong trang Friends có tab "Tin nhắn chờ", mở ra xem theo 3 cấp
> Channel → Member → Tin nhắn, có accept/decline.

---

## 1. Bố cục 3 cấp

Tab nằm trong vùng list của `FriendPage` (cạnh "Danh sách bạn bè"). Khuyến nghị 3 cột trong 1 panel:

```
┌──────────────┬──────────────┬──────────────────────────────┐
│ Channel chờ  │ Member       │ Tin nhắn                     │
│ (list)       │ (người gửi)  │ (nội dung + Accept/Decline)   │
├──────────────┼──────────────┼──────────────────────────────┤
│ • Admin ...  │ avatar Admin │ Admin: hello                 │
│ • Hoàng ...  │ @admin       │ Admin: bạn còn đó không      │
│              │              │ [Chấp nhận] [Từ chối]        │
└──────────────┴──────────────┴──────────────────────────────┘
```

- Cột 1: mỗi request = 1 DM channel đang chờ, hiện avatar + tên người gửi + tin cuối + thời gian + chấm chưa đọc.
- Cột 2: info người gửi (chỉ 1 người trong DM) + nút "Xem profile".
- Cột 3: toàn bộ tin trong request (dùng lại `Messages` component ở chế độ readonly? hoặc list đơn giản), cuối có 2 nút.
- Mobile: chuyển thành drill-down 3 màn (list → member → message) thay vì 3 cột.

## 2. Dữ liệu

- API list trả mỗi request kèm `sender`, `lastMessage`, `unread`.
- Chọn request → gọi `GET /channels/:channelId/messages` (dùng lại API messages của DM, người nhận đang PENDING vẫn đọc được trong request context) hoặc API chi tiết request trả kèm messages.
- Accept/decline → remove khỏi list, chọn item kế tiếp.

## 3. Route/state

- Có thể dùng query `?tab=requests&channel=<id>` để deep-link (giống feature forward dùng `?channel=`).
- Tab mặc định không đổi khi user đang chọn bạn bè bình thường.

## 4. Component

```
src/pages/Friend/components/PendingRequests/
  PendingRequests.tsx
  PendingRequestList.tsx
  PendingRequestDetail.tsx
  PendingRequests.module.scss
```

## 5. Empty / loading

- Không có request: `Empty` "Không có tin nhắn chờ".
- Loading: `Loading`.
- Lỗi: retry button.

## 6. Định nghĩa hoàn thành

- [ ] Tab hiện trong Friends, badge đúng.
- [ ] Click request → xem đủ tin + thông tin người gửi.
- [ ] Accept → DM xuất hiện ở sidebar chính, request mất khỏi tab, tự chọn item kế tiếp.
- [ ] Decline → mất khỏi tab, không báo cho người gửi chi tiết.
- [ ] Responsive: 3 cột desktop, drill-down mobile.
- [ ] eslint + tsc pass.
