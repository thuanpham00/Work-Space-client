# Phase 1 - Server: danh sách đích chuyển tiếp + hỗ trợ field `forwardedFrom`

> Repo: `server`. Kết quả mong đợi: client có 1 endpoint trả về toàn bộ đích hợp lệ (bạn bè + channel đã join ở mọi workspace),
> và `send_message` có thể đánh dấu tin là "chuyển tiếp từ tin X".

---

## 1. Vì sao cần endpoint riêng?

Client đã có:
- `GET /friends` - nhưng là danh sách friend có phân trang + status filter.
- `GET /workspaces` - danh sách workspace, `GET /workspaces/:id` - chi tiết 1 workspace (khi vào trang).

Modal chuyển tiếp cần **một lần gọi** trả đủ: bạn bè + channel đã join của tất cả workspace,
mỗi workspace kèm tên/avatar, channel kèm tên/loại/private và `channelId` của DM với từng bạn.
Gọi N workspace tuần tự sẽ chậm và lặp code. → thêm endpoint tổng hợp.

## 2. API

```
GET /channels/forward-targets?search=
→ SuccessResponse<{
  friends: Array<{
    userId: string
    username: string
    fullName: string | null
    avatar: string | null
    status: string
    channelId: string | null      // DM channel đã tồn tại (null nếu chưa nhắn lần nào)
  }>
  workspaces: Array<{
    workspaceId: string
    name: string
    avatar: string | null
    channels: Array<{
      channelId: string
      name: string | null
      isPrivate: boolean
      role: ChannelMemberRole
      memberCount?: number
    }>
  }>
}>
```

- `search` (optional, querySearch): lọc theo tên/username bạn bè và tên channel/workspace (server-side, ILIKE).
- Chỉ trả workspace/channel mà user là member ACTIVE; DM chỉ với friend ACTIVE.

## 3. Service

`server/src/services/channel.services.ts`:

```ts
export const getForwardTargets = async (userId: bigint, search: string) => {
  const like = search ? { contains: search, mode: 'insensitive' as const } : undefined

  const friendships = await databaseServices.prisma.friend.findMany({
    where: {
      status: FriendStatus.ACCEPTED,
      OR: [{ senderId: userId }, { receiverId: userId }],
      ...(like
        ? {
            OR: [
              { senderId: userId, receiver: { OR: [{ fullName: like }, { username: like }] } },
              { receiverId: userId, sender: { OR: [{ fullName: like }, { username: like }] } },
            ]
          }
        : {})
    },
    include: { sender: true, receiver: true }
  })

  // DM channel hiện có: lấy qua channelMembers của user có channel.type = DM
  // (map partnerId -> channelId), tránh N query.
  const dmChannels = await databaseServices.prisma.channel.findMany({
    where: { type: ChannelType.DM, members: { some: { userId, status: ACTIVE } } },
    select: { id: true, members: { select: { userId: true } } }
  })

  const workspaceMembers = await databaseServices.prisma.workspaceMember.findMany({
    where: { userId, status: ACTIVE },
    include: {
      workspace: true,
    }
  })
  // channels của mọi workspace đó: channelMember ACTIVE + channel chưa xóa
  const channels = await databaseServices.prisma.channelMember.findMany({
    where: {
      userId,
      status: ACTIVE,
      channel: {
        type: ChannelType.TEXT, // hoặc loại channel thường
        deletedAt: null,
        workspaceId: { in: workspaceMembers.map((m) => m.workspaceId) },
        ...(like ? { name: like } : {})
      }
    },
    include: { channel: true }
  })
  // gom channels theo workspaceId, workspace bị lọc sạch channel thì bỏ
}
```

> Lưu ý: tên bảng quan hệ Friend / ChannelMember / ChannelType đọc đúng theo `schema.prisma` thực tế trước khi code
> (xem `model Friend`, `enum ChannelType`, trạng thái member `ACTIVE`).

## 4. Route + controller

`channel.routes.ts` - đặt **trước** `/:channelId` để không bị hiểu là channelId:

```ts
router.get(
  '/forward-targets',
  accessTokenValidator,
  validateQuery(querySearch),
  asyncHandler(getForwardTargetsController)
)
```

`channel.controller.ts`:

```ts
export const getForwardTargetsController = async (req: Request, res: Response) => {
  const { userId } = req.body.decodeAccessToken as TokenPayload
  const { search = '' } = req.query as { search?: string }
  const data = await channelServices.getForwardTargets(BigInt(userId), String(search))
  return res.json({ message: 'Lấy danh sách chuyển tiếp thành công', data })
}
```

## 5. (Tuỳ chọn) Field `forwardedFrom` trên Message

Muốn UI kênh đích hiện nhãn "Đã chuyển tiếp" thì cần lưu nguồn:

```prisma
model Message {
  // ...
  forwardedFromId BigInt? @map("forwarded_from")
  forwardedFrom   Message? @relation("MessageForwards", fields: [forwardedFromId], references: [id], onDelete: SetNull)
  forwards        Message[] @relation("MessageForwards")
}
```

+ migration. `handleSendMessage` nhận `forwarded_from_message_id`, validate giống `reply_to_id`
(tồn tại, chưa thu hồi, không phải CONFIG - **không** bắt buộc cùng channel vì forward khác kênh),
lưu `forwardedFromId`, và trả preview `forwardedFrom` trong payload socket (id, senderId, sender.fullName,
content, messageType, createdAt).

Nếu v1 chưa cần nhãn → bỏ mục 5, chỉ cần endpoint ở mục 2-4.

## 6. Định nghĩa hoàn thành

- [ ] `GET /channels/forward-targets` trả đúng bạn bè + channel đã join ở mọi workspace.
- [ ] Không trả workspace/channel user đã rời, channel đã đóng, friend chưa ACCEPTED.
- [ ] `search` lọc không phân biệt hoa thường, không rò dữ liệu ngoài quyền.
- [ ] (Nếu làm mục 5) tin chuyển tiếp lưu được `forwardedFromId` và trả preview qua socket.
- [ ] `npx tsc --noEmit` + eslint pass.
