# Phase 3 - Metadata link: hiển thị người tạo cho ADMIN/OWNER

> Repo: `server` + `client`. Mục tiêu: admin biết link hiện tại do ai tạo, để truy vết khi có người lạ vào kênh. Không đổi schema (DB đã có `createdById`).

---

## 1. Server

- `getActiveInviteLink` trả thêm:

```ts
{
  code: string,
  url: string,
  expiresAt: string | null,
  createdBy: { id: string, fullName: string | null, username: string } | null,
  createdAt: string,
}
```

- Join `createdBy` từ quan hệ có sẵn trong Prisma; nếu user đã bị xoá thì trả `null`.
- Giữ nguyên status code (404 khi không có link ACTIVE).

## 2. Client

- `channel.api.ts` → `getLinkInviteChannel`: cập nhật type response có `createdBy`, `createdAt`.
- `InviteLinkSettings.tsx`: dưới input link, thêm dòng nhỏ "Tạo bởi <tên> - <dd/MM/yyyy HH:mm>" (chỉ hiện với ADMIN/OWNER vì chỉ họ mở được tab).
- `ChannelMemberModal` nếu có hiển thị hint hết hạn thì thêm cùng thông tin vào tooltip, không cần thêm dòng riêng.

## 3. Definition of done

- [x] GET link trả `createdBy` + `createdAt` (`createdBy = null` nếu user tạo đã bị xoá).
- [x] UI hiển thị "Tạo bởi <tên> - <dd/MM/yyyy HH:mm>" dưới hint hết hạn, không vỡ layout khi `createdBy = null`.
- [x] tsc pass cả 2 repo (client `tsc -b`, server `tsc --noEmit`), eslint pass.
