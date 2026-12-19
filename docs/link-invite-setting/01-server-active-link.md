# Phase 1 - Server: trả `code` cho link ACTIVE

> Kết quả mong đợi: `GET /channels/:channelId/link` trả thêm `code` để client có thể gọi API thu hồi link. Không đổi schema, không đổi DB.

---

## 1. Vấn đề

`channelServices.getActiveInviteLink` (`server/src/services/channel.services.ts` ~748) chỉ trả `{ url, expiresAt }`. API thu hồi cần `code` (`PATCH /channels/:channelId/link/:code/revoke`), nên client phải tách từ `url` - fragile khi domain đổi.

## 2. Sửa service

```ts
return {
  code: invite.code,
  url: `${envConfig.frontend_url}/invite/${invite.code}`,
  expiresAt: invite.expiresAt ? invite.expiresAt.toISOString() : null
}
```

## 3. Sửa type response

- Server: `InviteLinkData` (interface nội bộ quanh `channel.controller.ts` ~557 hoặc file response tương ứng) thêm `code: string`.
- Client: `channel.api.ts` → `getLinkInviteChannel` đổi type thành `{ code: string; url: string; expiresAt: string | null }`.

## 4. Lưu ý

- `getActiveInviteLink` hiện **throw 404** khi không có link ACTIVE. Client phải coi 404 là trạng thái "chưa có link", không phải lỗi (xử lý ở phase 3).
- Không cần đụng `createInviteLink` / `revokeInviteLink` - đã đúng.

## 5. Definition of done

- [ ] GET link trả `{ code, url, expiresAt }`.
- [ ] `npx tsc --noEmit` phía server pass.
