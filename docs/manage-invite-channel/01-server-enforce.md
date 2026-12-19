# Phase 1 - Server: member xem link, chỉ ADMIN/OWNER tạo/thu hồi

> Repo: `server`. Kết quả mong đợi: MEMBER kênh public GET được link; POST/PATCH bị 403. ADMIN/OWNER không đổi. Không đổi schema.

---

## 1. Vấn đề

Ba route link trong `channel.routes.ts` phải tách quyền: xem link là quyền của "người quản lý thành viên" (member public được), còn tạo/thu hồi là quyền quản trị.

## 2. Việc cần làm

> Đã triển khai: server có sẵn 2 validator phù hợp → **tái dùng, không viết mới**.

1. `GET /channels/:channelId/link` → giữ `canManageMembersValidator` (ADMIN/OWNER mọi kênh, MEMBER kênh public).
2. `POST /channels/:channelId/link` → `requireChannelAdmin` (chỉ ADMIN/OWNER).
3. `PATCH /channels/:channelId/link/:code/revoke` → `requireChannelAdmin` (chỉ ADMIN/OWNER).
4. Giữ `publicChannelOnlyValidator` sau đó cho cả 3 route: kênh private vẫn 403.
5. Không đổi các route khác (invite-friends, member list...).

## 3. Hành vi biên

- Kênh private: `publicChannelOnlyValidator` trả 403 "Kênh riêng tư không hỗ trợ link mời" cho cả GET.
- Member không phải thành viên kênh: `channelMemberValidator` 403 như cũ.
- Không cần kiểm tra quyền thu hồi theo `createdById`: chỉ ADMIN/OWNER tạo được link, và 1 kênh chỉ có 1 link ACTIVE.

## 4. Definition of done

- [x] MEMBER kênh public: GET 200; POST/PATCH 403 (`requireChannelAdmin`).
- [x] ADMIN/OWNER kênh public: GET/POST/PATCH hoạt động bình thường.
- [x] `npx tsc --noEmit` phía server pass.
- [x] Không có thay đổi schema/migration.
