# Forward - Phase 1: Server

> Repo: `server`. Chi tiết đầy đủ: [docs/foward-message/01-server.md](../../foward-message/01-server.md).
> Bản này chốt phần phụ thuộc vào Block/Tin nhắn chờ.

---

## 1. Endpoint

```
GET /channels/forward-targets?search=
→ { friends: ForwardTargetFriend[], workspaces: ForwardTargetWorkspace[] }
```

(Shape chi tiết ở doc gốc.)

## 2. Khác biệt khi đã có Block + Tin nhắn chờ

| Điểm | Xử lý |
|---|---|
| Bạn bè bị chặn | Loại khỏi `friends` nếu `getUserRelation(me, friend) === BLOCKED_BY_ME \|\| BLOCKED_ME` |
| Workspace/channel | Không ảnh hưởng block (block là quan hệ user-user) |
| DM `channelId` | Luôn trả channelId: dùng `getOrCreateDM` (không tạo bên trong GET? - xem mục 3) |
| DM đang PENDING | Vẫn trả kèm `requestPending: true` để client biết chuyển tiếp sẽ vào request |

## 3. Có nên tạo DM trong GET?

- Tạo side effect trong GET là không sạch (mỗi lần mở modal tạo channel khi user chỉ xem).
- Khuyến nghị: GET chỉ trả `channelId` nếu đã có; nếu chưa, trả `channelId: null`.
- Khi user chọn bạn bè đó: client gọi `POST /channels/dm { userId }` (idempotent, dùng `getOrCreateDM`) → lấy channelId → gửi.
- Thêm route `POST /channels/dm` nếu chưa có.

## 4. forwardedFrom (tuỳ chọn)

Giữ như doc gốc: `Message.forwardedFromId` + preview trong payload socket.

## 5. Định nghĩa hoàn thành

- [ ] Targets không chứa người bị chặn.
- [ ] Không tạo DM trong GET; có API `POST /channels/dm` idempotent.
- [ ] tsc + eslint pass.
