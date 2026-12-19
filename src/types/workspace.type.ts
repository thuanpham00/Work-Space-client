import type { Channel } from "./channel.type";
import type { StatusRequest, UserType, WorkspaceInvitePolicy } from "./user.type";
import { ChannelMemberRole } from "./channel.type";
export type WorkspaceType = {
  id: string;
  name: string;
  description: string;
  avatar: string | null;
  ownerId: string;
  channelCreationPolicy: ChannelCreationPolicy;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  categories: CategoryWorkspace[];
  countUnread?: number;
  owner: UserType;
  role?: WorkspaceMemberRole;
  workspaceStatus?: WorkspaceMemberStatus;
};

export type CategoryWorkspace = {
  id: string;
  workspaceId: string;
  name: string;
  position: number;
  createdAt: string;
  updatedAt: string;
  channels: Channel[];
};

export enum WorkspaceMemberStatus {
  ACTIVE = "ACTIVE",
  LEFT = "LEFT",
  BANNED = "BANNED",
  PENDING_INVITE = "PENDING_INVITE",
  PENDING_REQUEST = "PENDING_REQUEST",
  CANCELED = "CANCELED",
}

export enum WorkspaceMemberRole {
  MEMBER = "MEMBER",
  OWNER = "OWNER",
}

export enum ChannelCreationPolicy {
  OWNER_ONLY = "OWNER_ONLY",
  ALL_MEMBERS = "ALL_MEMBERS",
}

export type UpdateWorkspaceBodyType = {
  name?: string;
  description?: string | null;
  avatar?: string | null;
  policy?: ChannelCreationPolicy;
};

export type CreateWorkspaceBodyType = {
  name: string;
  description?: string | null;
  avatar?: string | null;
  policy?: ChannelCreationPolicy;
  categoryName?: string;
  channel?: {
    name: string;
    description?: string | null;
    type: string;
    isPrivate?: boolean;
  } | null;
};

export enum InviteDenialReason {
  OK = "OK",
  ALREADY_MEMBER = "ALREADY_MEMBER",
  ALREADY_PENDING_INVITE = "ALREADY_PENDING_INVITE",
  ALREADY_PENDING_REQUEST = "ALREADY_PENDING_REQUEST",
  FRIENDS_ONLY_POLICY = "FRIENDS_ONLY_POLICY",
  NO_FRIEND_REQUEST = "NO_FRIEND_REQUEST",
  SELF_INVITE = "SELF_INVITE",
}

export interface InviteSearchItem {
  id: string;
  username: string;
  displayName: string;
  fullName: string | null;
  avatar: string | null;
  friendStatus: StatusRequest | null;
  workspaceInvitePolicy: WorkspaceInvitePolicy | null;
  existingWorkspaceStatus: WorkspaceMemberStatus | null;
  canInvite: boolean;
  reason: InviteDenialReason;
}

export interface InviteSearchResponse {
  items: InviteSearchItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  workspaceId: string;
}

export interface InviteSearchParams {
  search?: string;
  page?: number;
  limit?: number;
}

// ============ CÂY THÀNH VIÊN THEO KÊNH (GET /workspaces/:workspaceId/members-tree) ============

export type WorkspaceMembersTreeMember = {
  userId: string;
  username: string | null;
  displayName: string | null;
  fullName: string | null;
  avatar: string | null;
  role: ChannelMemberRole;
};

export type WorkspaceMembersTreeChannel = {
  id: string;
  name: string | null;
  type: string | null;
  isPrivate: boolean;
  categoryId: string | null;
  memberCount: number;
  members: WorkspaceMembersTreeMember[];
};

export type WorkspaceMembersTreeCategory = {
  id: string;
  name: string | null;
  position: number;
  channels: WorkspaceMembersTreeChannel[];
};

export type WorkspaceMembersTree = {
  workspaceId: string;
  workspaceName: string | null;
  totalChannels: number;
  totalMembers: number;
  uniqueMembers: WorkspaceMembersTreeMember[];
  categories: WorkspaceMembersTreeCategory[];
};
