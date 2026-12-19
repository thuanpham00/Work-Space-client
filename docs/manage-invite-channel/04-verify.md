# Phase 4 - Verify

> Kiểm tra cuối sau khi xong phase 1-3.

## 1. Static checks

- [x] Client: `npx tsc -b` và `npx eslint <files đã đổi>` → pass.
- [x] Server: `npx tsc --noEmit` → pass.

> Các case tay dưới đây cần chạy app với 3 tài khoản nên CHƯA thực hiện. Kết quả static chỉ đảm bảo type/lint, không đảm bảo hành vi runtime.

## 2. Checklist tay (ma trận role × privacy)

Chuẩn bị 3 tài khoản: OWNER, ADMIN, MEMBER.

| Case | Thao tác | Kỳ vọng |
|---|---|---|
| 1 | MEMBER + kênh public mở "Mời bạn bè" | Không thấy URL link, không có nút copy; có notice "link do quản trị viên quản lý" |
| 2 | MEMBER + kênh public mở "Cài đặt kênh" | Không có menu "Link mời" (deep-link `invite-link` → rơi về Thông tin kênh) |
| 3 | MEMBER + kênh public gọi thẳng API `POST /channels/:id/link` (Postman/console) | 403 |
| 4 | ADMIN + kênh public | Tạo link, copy, thu hồi, tạo lại - hoạt động; thấy "Tạo bởi ..." |
| 5 | OWNER + kênh public | Như case 4 |
| 6 | ADMIN + kênh private mở "Link mời" | Notice "kênh riêng tư không hỗ trợ link"; không có request `GET /link` |
| 7 | MEMBER + kênh private | Không thấy menu "Link mời"; modal mời chỉ có Empty/notice |
| 8 | ADMIN tạo link, MEMBER đang mở tab | Không nháy lỗi; nếu member không có quyền thì không có request nào |
| 9 | ADMIN thu hồi link, ADMIN khác đang mở | Socket `channel_link_updated` → UI cập nhật về "chưa có link" |
| 10 | Chuyển kênh public → private khi đang có link | Sau khi socket `channel_updated` về, UI ẩn link đúng trạng thái mới |
| 11 | ADMIN tạo link, bấm tạo tiếp trong 15 phút | Nút bị disable + đếm ngược; gọi thẳng API → 429 |
| 12 | Link có hạn đã quá hạn, mở tab Link mời | Hiện "Link đã hết hạn" (không phải "chưa có link"), tạo link mới được ngay |

## 3. Regression

- [ ] "Mời bạn bè" trực tiếp (public + member) vẫn hoạt động như trước.
- [ ] Tab "Lời duyệt" của ADMIN/OWNER vẫn hoạt động.
- [ ] Popup thành viên: OWNER vẫn gán/gỡ admin và kick được; ADMIN kick được MEMBER; không ai kick được OWNER.

## 4. Ghi chú kết quả

Ghi lại case fail + log request/response để mở phase sửa tiếp.
