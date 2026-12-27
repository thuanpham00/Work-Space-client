/* eslint-disable @typescript-eslint/no-explicit-any */
import type {
  ChannelInviteResolvedPayload,
  ChannelInviteRevokedPayload,
  ChannelInviteWithdrawnPayload,
  ChannelInvitedPayload,
  ChannelReadPayload,
  ChannelRequestCancelledPayload,
  ChannelRequestResolvedPayload,
  ChannelRequestSentPayload,
  ChannelRequestWithdrawnPayload,
  ChannelUnreadPayload,
} from "../types/channel.type";
import type { ChannelMemberRole } from "../types/channel.type";
import type { Message } from "../types/message.type";
import type { FriendBlockPayload, FriendRequestPayload } from "../types/friend.type";
import type { ChannelCreationPolicy } from "../types/workspace.type";
import type { DMRequestReceivedPayload, DMRequestResolvedPayload } from "../types/dmRequest.type";

/** Server cấp token mới sau khi refresh thành công. */
export interface TokenRefreshPayload {
  accessToken: string;
  refreshToken: string;
}

/** Server báo lỗi auth (ví dụ RT hết hạn). */
export interface AuthErrorPayload {
  message: string;
  code?: number;
  type?: string;
  refreshToken?: string;
}

/** Đồng bộ trạng thái đã đọc 1 notification giữa các tab/thiết bị. */
export interface NotificationReadPayload {
  notificationId: string;
  unreadCount: number;
  readAt: string;
}

export type ChannelSettingsUpdatedPayload = unknown;
export type ChannelNicknamesUpdatedPayload = unknown;
export type ReceiveAttachmentsPayload = unknown;

/**
 * Payload của `channel_updated`.
 *
 * Server (`emitChannelMembersUpdated` trong `server/src/socket/events/channel.events.ts`)
 * emit cho từng member ACTIVE của channel qua room `user:{id}`.
 *
 * `action` chỉ có mặt khi server vừa tạo notification (đổi thông tin / đổi riêng tư):
 * - `privacy_updated` → kênh đổi public ↔ private (đổi quyền)
 * - `info_updated`    → kênh đổi tên / mô tả / category
 */
export type ChannelUpdatedPayload = {
  id: string;
  name: string;
  isPrivate: boolean;
  role: ChannelMemberRole;
  workspaceId: string | null;
  action?: "privacy_updated" | "info_updated";
  changedFields?: string[];
  actorId?: string;
};

/**
 * Payload của `channel_role_updated`.
 *
 * Server (`notifyChannelMemberRoleUpdated` trong `server/src/socket/events/channel.events.ts`)
 * emit cho đúng người bị đổi quyền qua room `user:{id}`.
 *
 * Quy ước: `actorId` / `actorName` = **người thực hiện** (Owner) — khác với
 * người nhận event. Nhờ vậy client không cần check actorId.
 */
export type ChannelRoleUpdatedPayload = {
  channelId: string;
  channelName: string | null;
  workspaceId: string | null;
  inviteToken: string | null;
  role: ChannelMemberRole;
  action: "granted" | "revoked";
  actorId: string;
  actorName: string;
};

export type WorkspaceUpdatedPayload = {
  workspaceId: string;
  policy?: ChannelCreationPolicy;
  avatar?: string | null;
  name?: string | null;
  description?: string | null;
};

/**
 * Payload của `channel_member_kicked`.
 *
 * Server (`notifyChannelMemberKicked` trong `server/src/socket/events/channel.events.ts`)
 * emit cho đúng người bị kick qua room `user:{id}`.
 *
 * `kickedById` / `kickedByName` = người thực hiện kick.
 */
export type ChannelMemberKickedEventPayload = {
  channelId: string;
  channelName: string | null;
  workspaceId: string | null;
  inviteToken: string | null;
  type: "member";
  userId: string;
  kickedById: string;
  kickedByName: string;
};

/**
 * Payload của `channel_member_removed`.
 *
 * Tái dùng `emitChannelMembersUpdated` → payload giống `channel_updated`.
 * Gửi cho các member CÒN LẠI (người bị kick đã thành LEFT nên không nhận).
 */
export type ChannelMemberRemovedPayload = ChannelUpdatedPayload;

/**
 * Payload của `channel_member_left`.
 *
 * Server emit cho chính người vừa rời kênh (đồng bộ tab / thiết bị khác).
 * Không có `type` như `ChannelEventBase` vì đây là event tự thân, không phải hành động của admin.
 */
export type ChannelMemberLeftPayload = {
  channelId: string;
  channelName: string | null;
  workspaceId: string | null;
  inviteToken: string | null;
};

/**
 * Payload của `channel_deleted`.
 *
 * Server emit cho từng member ACTIVE khi kênh bị đóng (soft delete).
 */
export type ChannelDeletedPayload = {
  channelId: string;
  channelName: string | null;
  workspaceId: string | null;
  inviteToken: string | null;
  type: "deleted";
  deletedById: string;
  deletedByName: string;
};

/**
 * Payload của `channel_link_updated`.
 *
 * Server emit cho từng member ACTIVE khi link mời của kênh đổi
 * (tạo link mới → link cũ bị thu hồi, hoặc thu hồi thủ công).
 * Client chỉ cần `channelId` để invalidate `["linkInviteChannel", channelId]`.
 */
export type ChannelLinkUpdatedPayload = {
  channelId: string;
  channelName: string | null;
  workspaceId: string | null;
  action: "created" | "revoked";
  code: string;
  url: string | null;
  expiresAt: string | null;
  actorId: string;
};

export type WorkspaceCategoriesUpdatedPayload = {
  workspaceId: string;
};

/**
 * Payload của `workspace_created`.
 *
 * Server emit cho chính owner khi họ tạo workspace thành công → đồng bộ
 * các tab / thiết bị khác đang mở danh sách workspace ở sidebar.
 */
export type WorkspaceCreatedPayload = {
  workspaceId: string;
};

/**
 * Payload của `workspace_closed`.
 *
 * Server (`emitWorkspaceClosed` trong `server/src/socket/events/workspace.events.ts`)
 * emit cho mọi member ACTIVE đang online khi owner đóng workspace (soft delete).
 */
export type WorkspaceClosedPayload = {
  workspaceId: string;
  workspaceName: string | null;
  closedById: string;
  closedByName: string;
};

/**
 * Payload của `channel_created`.
 *
 * Server (`emitChannelCreated` trong `server/src/socket/events/channel.events.ts`)
 * emit cho **người tạo kênh** + **OWNER(s) workspace** khi có kênh mới.
 *
 * - Người tạo → sidebar phải hiện kênh mới (`GET /workspaces/:id` chỉ trả channel
 *   mà user là member ACTIVE).
 * - Owner workspace → cây "Tổng thành viên" hiện toàn bộ channel của workspace.
 *
 * Member thường KHÔNG nhận event này (kênh mới họ chưa join → chưa thấy).
 */
export type ChannelCreatedPayload = {
  channelId: string;
  workspaceId: string;
};

/**
 * Payload của `channel_pin_updated`.
 *
 * Server (`emitChannelPinUpdated` trong `server/src/socket/events/channel.events.ts`)
 * emit cho mọi socket đang ở trong room `channel:{channelId}` khi 1 tin nhắn
 * được ghim / bỏ ghim trong channel đó.
 *
 * Chỉ user ĐANG MỞ channel mới nhận event → client dùng để đồng bộ trạng thái
 * ghim giữa các tab/thiết bị của những user đó.
 */
export interface ChannelPinUpdatedPayload {
  channelId: string;
  action: "pinned" | "unpinned";
  messageId: string;
  pinnedBy: string;
  pinnedByName: string | null;
  pinnedAt: string;
}

/**
 * Payload của `message_reaction_updated`.
 *
 * Mirror `MessageReactionUpdatedPayload` bên server. `reactions` là trạng thái
 * ĐẦY ĐỦ của tin nhắn sau khi đổi → client thay thế, không cộng dồn.
 */
export interface MessageReactionUpdatedPayload {
  channelId: string;
  messageId: string;
  /** User vừa thao tác → bỏ qua echo của chính mình nếu đã optimistic. */
  actorId: string;
  reactions: {
    emoji: string;
    unified: string;
    shortcode: string;
    count: number;
    userIds: string[];
    users: {
      id: string;
      fullName: string | null;
      username: string | null;
      avatar: string | null;
    }[];
    reactedByMe: boolean;
  }[];
}

/**
 * Payload của `message_recalled`.
 *
 * Mirror `MessageRecalledPayload` bên server. Không có nội dung (đã xoá)
 * → client chỉ cần id để thay tin nhắn thành placeholder.
 */
export interface MessageRecalledPayload {
  channelId: string;
  messageId: string;
  senderId: string;
}

/**
 * Payload của `message_edited`.
 *
 * Mirror `MessageEditedPayload` bên server.
 */
export interface MessageEditedPayload {
  channelId: string;
  messageId: string;
  content: string;
  updatedAt: string;
  senderId: string;
}

/**
 * Payload của `channel_cleared`.
 *
 * Server emit cho CHÍNH user vừa "xóa cuộc trò chuyện" qua room `user:{id}`
 * (mọi tab / thiết bị của họ). Người kia KHÔNG nhận - lịch sử của họ không đổi.
 * `clearedUpToMessageId` = null khi channel rỗng lúc xóa.
 */
export interface ChannelClearedPayload {
  channelId: string;
  clearedUpToMessageId: string | null;
}

export interface ServerToClientEvents {
  // -- auth / vòng đời (đang xử lý ở App.tsx) --
  token_refresh: TokenRefreshPayload;
  auth_error: AuthErrorPayload;

  // -- phòng chat (đang xử lý ở useChannelSocket) --
  receive_message: Message;
  receive_message_global: Message;
  receive_attachments: ReceiveAttachmentsPayload;
  channel_settings_updated: ChannelSettingsUpdatedPayload;
  channel_nicknames_updated: ChannelNicknamesUpdatedPayload;
  channel_updated: ChannelUpdatedPayload;
  channel_member_role_updated: ChannelUpdatedPayload;
  channel_role_updated: ChannelRoleUpdatedPayload;
  workspace_updated: WorkspaceUpdatedPayload;
  workspace_categories_updated: WorkspaceCategoriesUpdatedPayload;
  workspace_created: WorkspaceCreatedPayload;
  workspace_closed: WorkspaceClosedPayload;
  channel_created: ChannelCreatedPayload;
  channel_pin_updated: ChannelPinUpdatedPayload;
  message_reaction_updated: MessageReactionUpdatedPayload;
  message_recalled: MessageRecalledPayload;
  message_edited: MessageEditedPayload;

  // -- membership + metadata channel (đang xử lý ở useSocketChannel) --
  channel_invited: ChannelInvitedPayload;
  channel_invite_revoked: ChannelInviteRevokedPayload;
  channel_request_sent: ChannelRequestSentPayload;
  channel_request_cancelled: ChannelRequestCancelledPayload;
  channel_invite_resolved: ChannelInviteResolvedPayload;
  channel_invite_withdrawn: ChannelInviteWithdrawnPayload;
  channel_request_resolved: ChannelRequestResolvedPayload;
  channel_request_withdrawn: ChannelRequestWithdrawnPayload;
  channel_member_kicked: ChannelMemberKickedEventPayload;
  channel_member_removed: ChannelMemberRemovedPayload;
  channel_member_left: ChannelMemberLeftPayload;
  channel_deleted: ChannelDeletedPayload;
  channel_link_updated: ChannelLinkUpdatedPayload;
  channel_cleared: ChannelClearedPayload;

  // -- badge unread sidebar (đang xử lý ở ListMenu.tsx) --
  channel_unread: ChannelUnreadPayload;
  channel_read: ChannelReadPayload;

  // -- đồng bộ notification (đang xử lý ở NotificationBell.tsx) --
  notification_read: NotificationReadPayload;
  notification_read_all: void;

  // -- kết bạn (đang xử lý ở useSocketFriend.ts) --
  friend_request_sent: FriendRequestPayload;
  friend_request_received: FriendRequestPayload;
  friend_request_resolved: FriendRequestPayload;
  friend_request_withdrawn: FriendRequestPayload;

  // -- tin nhắn chờ (đang xử lý ở useSocketDMRequest) --
  dm_request_received: DMRequestReceivedPayload;
  dm_request_resolved: DMRequestResolvedPayload;

  // -- chặn / bỏ chặn (đang xử lý ở useSocketFriend) --
  friend_blocked: FriendBlockPayload;
  friend_unblocked: FriendBlockPayload;
}

// ============================================================================
// Client → Server (client dùng `socket.emit`)
// ============================================================================

/** Ack của `send_message`: xác nhận server đã lưu tin vào DB. */
export interface SendMessageAck {
  ok: boolean;
  message?: Message;
  /** channelId thật (khi tin đầu tạo DM mới). */
  channelId?: string;
}

export interface SendMessageEmitPayload {
  channel_id?: string;
  /** User đích khi gửi tin đầu cho người chưa có DM (server sẽ tạo channel). */
  target_user_id?: string;
  content: string;
  message_type: string;
  files?: any[];
  /** Id tin gốc khi reply (không gửi khi tin thường). */
  reply_to_id?: string;
}

export interface SendGifEmitPayload {
  channel_id: string;
  file_name: string;
  file_url: string;
  mime_type: string;
  file_size: any;
}

export interface MarkReadEmitPayload {
  channel_id: string;
  message_id: string;
}

export interface ClientToServerEvents {
  heartbeat: void;
  join_channel: string;
  leave_channel: string;
  mark_read: MarkReadEmitPayload;
  send_message: (
    payload: SendMessageEmitPayload,
    ack?: (res: SendMessageAck) => void,
  ) => void;
  send_gif: SendGifEmitPayload;
}

/** Tên event server → client, dùng thay cho string literal rải rác. */
export const SOCKET_LISTEN_EVENT = {
  TOKEN_REFRESH: "token_refresh",
  AUTH_ERROR: "auth_error",
  RECEIVE_MESSAGE: "receive_message",
  RECEIVE_MESSAGE_GLOBAL: "receive_message_global",
  RECEIVE_ATTACHMENTS: "receive_attachments",
  CHANNEL_SETTINGS_UPDATED: "channel_settings_updated",
  CHANNEL_NICKNAMES_UPDATED: "channel_nicknames_updated",
  CHANNEL_UPDATED: "channel_updated",
  CHANNEL_MEMBER_ROLE_UPDATED: "channel_member_role_updated",
  CHANNEL_ROLE_UPDATED: "channel_role_updated",
  WORKSPACE_UPDATED: "workspace_updated",
  WORKSPACE_CATEGORIES_UPDATED: "workspace_categories_updated",
  WORKSPACE_CREATED: "workspace_created",
  WORKSPACE_CLOSED: "workspace_closed",
  CHANNEL_CREATED: "channel_created",
  CHANNEL_PIN_UPDATED: "channel_pin_updated",
  MESSAGE_REACTION_UPDATED: "message_reaction_updated",
  MESSAGE_RECALLED: "message_recalled",
  MESSAGE_EDITED: "message_edited",
  CHANNEL_INVITED: "channel_invited",
  CHANNEL_INVITE_REVOKED: "channel_invite_revoked",
  CHANNEL_REQUEST_SENT: "channel_request_sent",
  CHANNEL_REQUEST_CANCELLED: "channel_request_cancelled",
  CHANNEL_INVITE_RESOLVED: "channel_invite_resolved",
  CHANNEL_INVITE_WITHDRAWN: "channel_invite_withdrawn",
  CHANNEL_REQUEST_RESOLVED: "channel_request_resolved",
  CHANNEL_REQUEST_WITHDRAWN: "channel_request_withdrawn",
  CHANNEL_MEMBER_KICKED: "channel_member_kicked",
  CHANNEL_MEMBER_REMOVED: "channel_member_removed",
  CHANNEL_MEMBER_LEFT: "channel_member_left",
  CHANNEL_DELETED: "channel_deleted",
  CHANNEL_LINK_UPDATED: "channel_link_updated",
  CHANNEL_CLEARED: "channel_cleared",
  CHANNEL_UNREAD: "channel_unread",
  CHANNEL_READ: "channel_read",
  NOTIFICATION_READ: "notification_read",
  NOTIFICATION_READ_ALL: "notification_read_all",
  FRIEND_REQUEST_SENT: "friend_request_sent",
  FRIEND_REQUEST_RECEIVED: "friend_request_received",
  FRIEND_REQUEST_RESOLVED: "friend_request_resolved",
  FRIEND_REQUEST_WITHDRAWN: "friend_request_withdrawn",
  FRIEND_BLOCKED: "friend_blocked",
  FRIEND_UNBLOCKED: "friend_unblocked",
  DM_REQUEST_RECEIVED: "dm_request_received",
  DM_REQUEST_RESOLVED: "dm_request_resolved",
} as const satisfies Record<string, keyof ServerToClientEvents>;

/** Tên event client → server, dùng thay cho string literal rải rác. */
export const SOCKET_EMIT_EVENT = {
  HEARTBEAT: "heartbeat",
  JOIN_CHANNEL: "join_channel",
  LEAVE_CHANNEL: "leave_channel",
  MARK_READ: "mark_read",
  SEND_MESSAGE: "send_message",
  SEND_GIF: "send_gif",
} as const satisfies Record<string, keyof ClientToServerEvents>;

/**
 * Event đặc biệt của `socket.io-client` (không phải do server emit).
 *
 * Tách riêng khỏi `SOCKET_LISTEN_EVENT` vì nó không có payload server→client
 * và không nằm trong `ServerToClientEvents`.
 */
export const SOCKET_CLIENT_EVENT = {
  CONNECT: "connect",
} as const;

export type SocketListenEventName = keyof ServerToClientEvents;
export type SocketEmitEventName = keyof ClientToServerEvents;
