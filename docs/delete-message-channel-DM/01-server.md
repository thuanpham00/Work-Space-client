# Phase 1 - Server: mốc ẩn tin theo user + API xóa

> Repo: `server`. Kết quả mong đợi: A gọi `DELETE /channels/:id/messages` → `GET /channels/:id/messages` phía A không còn tin cũ, phía B không đổi.

---

## 1. Schema + migration

`schema.prisma` → `model ChannelMember`:

```prisma
clearedUpToMessageId BigInt?   @map("cleared_up_to_message_id")
clearedAt            DateTime? @map("cleared_at")
```

Migration (đặt tên `20261220_add_channel_member_cleared_messages`):

```sql
ALTER TABLE "channel_members" ADD COLUMN "cleared_up_to_message_id" BIGINT;
ALTER TABLE "channel_members" ADD COLUMN "cleared_at" TIMESTAMP(3);
```

Chạy `npx prisma generate` sau khi sửa schema.

## 2. Service

`channel.services.ts`:

- Helper nội bộ `getClearedUpTo(channelId, userId)` → `ChannelMember.clearedUpToMessageId` (null = không lọc).
- `getMessagesForDM(channelId, limit, page, currentUserId)`:
  - `where: { channelId, deletedAt: null, ...(clearedId ? { id: { gt: clearedId } } : {}) }`
  - `count` dùng **cùng** điều kiện → `total`/phân trang đúng.
  - `replyTo` đã ẩn với user → trả `replyTo: null` (phase 4 làm chặt, phase này chỉ message list).
- `clearConversation(channelId, userId)`:

```ts
return await databaseServices.prisma.$transaction(async (tx) => {
  const maxMessage = await tx.message.findFirst({
    where: { channelId },
    orderBy: { id: 'desc' },
    select: { id: true }
  })

  const clearedUpToMessageId = maxMessage?.id ?? null

  const member = await tx.channelMember.update({
    where: { channelId_userId: { channelId, userId } },
    data: { clearedUpToMessageId, clearedAt: new Date() },
    select: { clearedUpToMessageId: true, clearedAt: true }
  })

  if (clearedUpToMessageId !== null) {
    await tx.channelReadState.upsert({
      where: { userId_channelId: { userId, channelId } },
      create: { userId, channelId, lastReadMessageId: clearedUpToMessageId, lastReadAt: new Date() },
      update: { lastReadMessageId: clearedUpToMessageId, lastReadAt: new Date() }
    })
  }

  return member
})
```

- Validate: chỉ channel `type === DM` và member ACTIVE (nếu không → 400/403).
- Sau transaction: `resetUnread(channelId, userId)` + emit `channel_cleared` (phase 3).

## 3. Controller + route

`channel.controller.ts`:

```ts
export const clearConversationController = async (req: AuthenticatedRequest, res: Response) => {
  const { channelId } = req.params as ChannelIdParams
  const { user_id } = req.decode_authorization as TokenPayload
  const data = await channelServices.clearConversation(BigInt(channelId), BigInt(user_id))
  res.json({ message: 'Đã xóa cuộc trò chuyện', data })
}
```

`channel.routes.ts`:

```ts
router.delete(
  '/:channelId/messages',
  accessTokenValidator,
  validateParams(channelIdSchema),
  checkChannelExistAndUserIsMember,
  asyncHandler(clearConversationController)
)
```

> Lưu ý: `GET /:channelId/messages` đã có `checkChannelExistAndUserIsMember` → dùng lại.

## 4. Preview lastMessage ở sidebar

`friend.services.ts` → `getAllFriendsChannels`: khi query `lastMessage` cho từng channel, phải bỏ các tin `id <= clearedUpToMessageId` của member hiện tại. Cách gọn: query kèm `channelMember` của user (đã có trong `channelList.members`), lấy mốc rồi lọc trong map.

## 5. Định nghĩa hoàn thành

- [ ] A xóa → `GET messages` A rỗng, `total_page = 0`; B không đổi.
- [ ] Sidebar A không còn preview tin cũ; B vẫn còn.
- [ ] A gửi/nhận tin mới → hiện đúng, phân trang không lệch.
- [ ] `lastReadMessageId` = mốc xóa, unread A = 0.
- [ ] Gọi xóa 2 lần liên tiếp không lỗi.
- [ ] `npx tsc --noEmit` + eslint pass.
