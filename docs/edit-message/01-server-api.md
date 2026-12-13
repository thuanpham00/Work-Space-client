# Phase 1 - Server: API chỉnh sửa tin nhắn

> Mục tiêu: `PATCH /channels/:channelId/messages/:messageId` cập nhật `content` của tin nhắn thuộc chính người gửi.

---

## 1.1 Schema validate

Trong `server/src/models/schemas/user.schemas.ts` (nơi đang có `pinMessageSchema`, `reactionBodySchema`):

```ts
// Schema body cho route chỉnh sửa tin nhắn
export const editMessageSchema = z.object({
  content: z.string().trim().min(1, 'Nội dung tin nhắn không được để trống').max(4000, 'Tin nhắn tối đa 4000 ký tự'),
})

export type EditMessageBody = z.infer<typeof editMessageSchema>
```

Reuse `channelIdAndMessageIdParamSchema` (đã có) cho params.

## 1.2 Service

Trong `server/src/services/channel.services.ts`, đặt cạnh `recallMessage`:

```ts
async editMessage(channelId: bigint, messageId: bigint, userId: bigint, content: string) {
  // 1. Tìm message
  // 2. Validate
  // 3. Update
  // 4. Invalidate cache
}
```

Các bước:

1. `prisma.message.findUnique({ where: { id: messageId }, select: { id, channelId, senderId, messageType, deletedAt } })`.
   - Không tồn tại hoặc `channelId` khác param → 404 `Tin nhắn không tồn tại trong channel này`.
2. `deletedAt !== null` → 400 `Không thể chỉnh sửa tin nhắn đã thu hồi`.
3. `messageType === MessageType.CONFIG` → 400 `Không thể chỉnh sửa tin nhắn hệ thống`.
4. `senderId !== userId` → 403 `Bạn chỉ có thể chỉnh sửa tin nhắn của chính mình`.
5. `prisma.message.update({ where: { id: messageId }, data: { content } })` → `updatedAt` tự cập nhật.
6. Invalidate cache tin nhắn mới nhất của channel (dùng helper `invalidateChannelLatestMessage` như recall) vì preview/unread có thể dựa vào content.
7. Trả về `{ messageId: string, channelId: string, content: string, updatedAt: string }`.

## 1.3 Controller

Trong `server/src/controllers/channel.controller.ts`, đặt cạnh `recallMessageController`:

```ts
export const editMessageController = async (req: AuthenticatedRequest, res: Response) => {
  const { channelId, messageId } = req.params as ChannelIdAndMessageIdParams
  const { user_id: userId } = req.decode_authorization as TokenPayload
  const { content } = req.body as EditMessageBody

  const result = await channelServices.editMessage(BigInt(channelId), BigInt(messageId), BigInt(userId), content)

  // Đồng bộ cho những user đang mở channel này (phase 2)
  emitMessageEdited(BigInt(channelId), { ...result, senderId: userId })

  const response: ApiResponse<{ messageId: string; content: string; updatedAt: string }> = {
    message: 'Chỉnh sửa tin nhắn thành công',
    data: { messageId: result.messageId, content: result.content, updatedAt: result.updatedAt }
  }

  res.json(response)
}
```

## 1.4 Route

Trong `server/src/routes/channel.routes.ts`, đặt cạnh route recall:

```ts
// chỉnh sửa tin nhắn của chính mình
router.patch(
  '/:channelId/messages/:messageId',
  accessTokenValidator,
  validateParams(channelIdAndMessageIdParamSchema),
  channelMemberValidator,
  validate(editMessageSchema),
  asyncHandler(editMessageController)
)
```

> Lưu ý: import `editMessageSchema`, `EditMessageBody`, `editMessageController` đúng chỗ trong file route/controller.

## Checklist

- [x] `editMessageSchema` + `EditMessageBody`
- [x] `channelServices.editMessage` với đủ 4 nhánh lỗi
- [x] `editMessageController`
- [x] Route `PATCH /:channelId/messages/:messageId`
- [x] Invalidate cache latest message
