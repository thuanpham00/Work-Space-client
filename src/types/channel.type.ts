import type { UserBasic, UserType } from "./user.type";
import type { CategoryWorkspace, WorkspaceMemberRole, WorkspaceMemberStatus } from "./workspace.type";

export enum ChannelMemberRole {
  ADMIN = "ADMIN",
  MEMBER = "MEMBER",
  OWNER = "OWNER",
}

export enum ChannelType {
  TEXT = "TEXT",
  VOICE = "VOICE",
  DM = "DM",
}

export interface Channel {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  type: string;
  isPrivate: boolean;
  createdAt: string;
  updatedAt: string;
  members: ChannelMember[];
  config: ChannelConfig;
  nicknames: ChannelMemberNickname[];
  category: CategoryWorkspace;
  role: ChannelMemberRole;
}

export interface ChannelBody {
  workspaceId: string;
  name: string;
  type: string;
  categoryId: string;
  description: string;
  isPrivate: boolean;
}

export interface ChannelConfig {
  id: string;
  channelId: string;
  backgroundUrl: string;
  backgroundColor: string;
  accent: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChannelSettingsBody {
  backgroundUrl: string;
  accent: string;
}

export interface ChannelNicknameUpdate {
  userId: string;
  nickname: string;
}

export interface ChannelNicknamesBody {
  nickname: ChannelNicknameUpdate;
}

export interface ChannelMemberNickname {
  id: string;
  channelId: string;
  userId: string;
  user: UserType;
  nickname: string;
  updatedAt: string;
}

export type ChannelUnreadPayload = {
  channelId: string;
  workspaceId: string | null;
  type: ChannelType; // "DM" | "TEXT" | "VOICE"
  count: number; // server tính: total - last_read
  lastMessageId: string;
  senderId: string;
};

export type ChannelReadPayload = {
  channelId: string;
  messageId: string | null;
};

export type ChannelUnread = {
  workspaceId: string | null; // null = channel DM (không thuộc workspace nào)
  channelId: string;
  type: ChannelType;
  lastMessageId: string;
  count: number;
  unread: boolean;
  lastReadMessageId?: string | null;
};

export type ChannelMember = {
  userId: string;
  username: string;
  avatar: string;
  fullName: string;
  role: ChannelMemberRole;
};

// Response của PATCH /channels/:channelId/members/:userId/role
export type UpdateChannelMemberRoleResponse = {
  channelId: string;
  userId: string;
  role: ChannelMemberRole;
  updatedById: string;
  /** false = role đã đúng sẵn, không có thay đổi nào (server không tạo notification) */
  changed: boolean;
};

export type ChannelSearchType = {
  id: string;
  name: string;
  description: string;
  type: ChannelType;
  workspaceId: string;
  categoryId: string;
  workspaceName: string;
  workspaceOwner: string;
  channelMemberStatus: WorkspaceMemberStatus;
};

export type ChannelProfile = {
  id: string;
  workspaceId: string;
  workspaceName: string;
  categoryId: string;
  name: string;
  description: string;
  type: string;
  isPrivate: boolean;
  createdAt: string;
  updatedAt: string;
  channelStatus: WorkspaceMemberStatus;
  workspaceOwner: UserBasic;
  channelRole: ChannelMemberRole;
  workspaceRole: WorkspaceMemberRole;
  quantityMembers: number;
};

// Request body cho POST /:channelId/invite
export interface InviteUserToChannelBody {
  userId: string;
}

export interface InfoStatusChannelResponse {
  channelId: string;
  userId: string;
  status: string;
}

export interface ChannelRequestItem {
  userId: string;
  username: string;
  avatar: string;
  fullName: string;
  role: ChannelMemberRole;
  type: string;
  invitedById: string;
  invitedByName: string;
  requestedById: string;
  invitedAt: string;
  joinedAt: string;
}

// ============ SOCKET EVENT PAYLOADS (nhóm 1 — người bị tác động) ============

/** Base payload chung cho các event về membership của channel */
export type ChannelEventBase = {
  channelId: string;
  channelName: string | null;
  workspaceId: string | null;
};

/** User được mời vào channel */
export type ChannelInvitedPayload = ChannelEventBase & {
  type: "invite";
  invitedById: string;
  invitedByName: string;
};

/** Lời mời bị admin thu hồi */
export type ChannelInviteRevokedPayload = ChannelEventBase & {
  type: "invite";
  revokedById: string;
  revokedByName: string;
};

/** Yêu cầu tham gia được duyệt / từ chối */
export type ChannelRequestResolvedPayload = ChannelEventBase & {
  type: "join";
  status: "ACTIVE" | "LEFT";
  action: "approved" | "rejected";
  resolvedById: string;
  resolvedByName: string;
};

/** Lời mời được chính user đó accept / reject (đồng bộ tab khác của B) */
export type ChannelInviteResolvedPayload = ChannelEventBase & {
  type: "invite";
  status: "ACTIVE" | "LEFT";
  action: "accepted" | "rejected";
  /** User thực hiện thao tác — dùng để bỏ qua toast ở tab đã bấm nút */
  actorId: string;
  actorName: string | null;
};

/** Socket riêng báo cho ADMIN khi B accept / reject lời mời (tương tự channel_request_withdrawn) */
export type ChannelInviteWithdrawnPayload = ChannelEventBase & {
  type: "invite";
  status: "ACTIVE" | "LEFT";
  action: "accepted" | "rejected";
  /** B — người accept / reject */
  actorId: string;
  actorName: string | null;
};

/** Membership trong workspace thay đổi → sidebar cần refresh */
export type WorkspaceUpdatedPayload = {
  workspaceId: string;
  channelId: string;
  reason: "joined" | "left";
};

export interface ChannelRequestSentPayload extends ChannelEventBase {
  type: "join";
  status: "PENDING_REQUEST";
  action: "requested";
  actorId: string;
}

/** User vừa hủy yêu cầu tham gia channel (đồng bộ các tab/thiết bị khác) */
export interface ChannelRequestCancelledPayload extends ChannelEventBase {
  type: "join";
  status: "CANCELED";
  action: "cancelled";
  actorId: string;
}

/** Socket chung báo cho ADMIN về mọi biến động join-request của B (gộp received cũ vào đây) */
export interface ChannelRequestWithdrawnPayload extends ChannelEventBase {
  type: "join";
  status: "PENDING_REQUEST" | "CANCELED" | "ACTIVE" | "LEFT";
  action: "requested" | "cancelled" | "approved" | "rejected";
  /** B — người gửi / hủy / được duyệt / bị từ chối */
  actorId: string;
  requesterId: string;
  requesterName: string | null;
  requesterAvatar?: string | null;
}

/** User bị kick khỏi channel (gửi riêng cho người bị kick qua room `user:{id}`) */
export interface ChannelMemberKickedPayload extends ChannelEventBase {
  type: "member";
  userId: string;
  kickedById: string;
  kickedByName: string;
}

// ============ CHUYỂN TIẾP TIN NHẮN (GET /channels/forward-targets) ============

export interface ForwardTargetFriend {
  userId: string;
  username: string | null;
  displayName: string | null;
  fullName: string | null;
  avatar: string | null;
  channelId: string | null;
}

export interface ForwardTargetChannel {
  channelId: string;
  name: string | null;
  isPrivate: boolean;
  role: ChannelMemberRole;
  workspaceId: string;
  workspaceName: string | null;
  workspaceAvatar: string | null;
  workspaceRole: WorkspaceMemberRole;
}

export interface ForwardTargets {
  friends: ForwardTargetFriend[];
  channels: ForwardTargetChannel[];
}
