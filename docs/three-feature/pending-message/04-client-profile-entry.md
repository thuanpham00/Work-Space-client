# Tin nhắn chờ - Phase 4: Nút trong profile user

> Repo: `client`. Kết quả: mở profile của 1 user → có nút "Tin nhắn chờ" (chỉ hiện khi có request từ user đó hoặc hiện số tổng),
> bấm vào mở đúng request như tab phase 3.

---

## 1. Ý nghĩa nút

Từ profile của user X, "Tin nhắn chờ" có 2 nghĩa khả dĩ - chốt 1:

| Nghĩa | Hành vi |
|---|---|
| **A. Request từ X tới mình** (khuyến nghị) | Nếu có request PENDING từ X → nút "Xem tin nhắn chờ" mở đúng DM X trong tab request. Nếu không → không hiện nút, thay bằng "Nhắn tin" bình thường. |
| B. Tổng request của mình | Nút luôn hiện kèm badge, mở tab request (không phụ thuộc X). |

Chọn A vì đúng ngữ cảnh profile: bạn đang xem người đó.

## 2. Logic hiển thị

Dùng `getUserRelation` + kiểm tra request:

```
relation = getUserRelation(me, X)
if (relation === BLOCKED_*)  → ẩn "Nhắn tin", ẩn "Tin nhắn chờ"
if (relation === FRIEND)     →  nút "Nhắn tin" bình thường
if (relation === REQUEST_PENDING) {
   nếu X là người gửi request DM → nút "Tin nhắn chờ (1)"
   nếu X là người nhận request DM (mình đã gửi) → nút "Đã gửi yêu cầu" / "Xem tin nhắn"
}
if (relation === STRANGER)   →  nút "Nhắn tin" (gửi sẽ thành request)
if (relation === SELF)       →  không có
```

## 3. UI

- Trong `InfoUser` (panel phải) thêm block action dưới avatar: `Nhắn tin`, `Tin nhắn chờ (n)`, `Kết bạn`, `Chặn`.
- Mỗi nút là `Button` full width, icon trái.
- Badge số request chưa đọc từ user đó.
- Mobile: sticky bottom action bar.

## 4. Điều hướng

- Bấm "Tin nhắn chờ" → `/friends?tab=requests&channel=<channelId>` (cùng deep-link phase 3).
- Nếu profile mở từ trong channel chat thì đóng drawer/side panel khi điều hướng.

## 5. Định nghĩa hoàn thành

- [ ] Profile của người có request → hiện nút đúng số, bấm mở đúng request.
- [ ] Profile bạn bè → chỉ "Nhắn tin".
- [ ] Profile người bị chặn → không có nút nhắn/chờ.
- [ ] Profile người lạ chưa có request → "Nhắn tin" (gửi thành request).
- [ ] eslint + tsc pass.
