# Phase 2 - Client: API tạo / thu hồi link

> Kết quả mong đợi: `channel.api.ts` có đủ 3 hàm link (get / create / revoke) với type khớp server.

---

## 1. Thêm vào `src/apis/channel.api.ts`

Đặt cạnh `getLinkInviteChannel` (~175):

```ts
getLinkInviteChannel: (channelId: string) => {
  return Http.get<SuccessResponse<{ code: string; url: string; expiresAt: string | null }>>(
    `/channels/${channelId}/link`,
  );
},

/** Tạo link mời mới. ttlSeconds: null = không hết hạn, số = hết hạn sau n giây. Link cũ bị thu hồi tự động. */
createLinkInviteChannel: (channelId: string, ttlSeconds: number | null) => {
  return Http.post<
    SuccessResponse<{ code: string; url: string; expiresAt: string | null; createdAt: string }>
  >(`/channels/${channelId}/link`, { ttlSeconds });
},

/** Thu hồi link mời theo code. */
revokeLinkInviteChannel: (channelId: string, code: string) => {
  return Http.patch<SuccessResponse<{ code: string; status: string; revokedAt: string | null }>>(
    `/channels/${channelId}/link/${code}/revoke`,
  );
},
```

## 2. Preset TTL (hằng số dùng chung UI)

Khai báo trong file section UI (phase 3) hoặc constants:

```ts
export const INVITE_LINK_TTL_OPTIONS = [
  { label: "1 giờ", value: 3600 },
  { label: "24 giờ", value: 86400 },
  { label: "7 ngày", value: 604800 },
  { label: "30 ngày", value: 2592000 },
] as const;
```

## 3. Definition of done

- [ ] 3 hàm link đầy đủ, type khớp response server.
- [ ] `npx tsc --noEmit -p tsconfig.app.json` pass.
