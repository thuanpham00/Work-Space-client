import type { LastMessageType } from "./message.type";

export type FriendStatusRequestType = {
  status: string;
  search: string;
};

export interface FriendResponse {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  status: string;
  fullName: string;
  createdAt: string;
}

export enum StatusUser {
  ONLINE = "ONLINE",
  OFFLINE = "OFFLINE",
  BUSY = "BUSY",
}

export interface FriendDMChannelResponse {
  id: string;
  channelId: string;
  name: string | null;
  description: string | null;
  type: string | null;
  isPrivate: boolean;
  createdAt: string;
  updatedAt: string;
  friend: {
    id: string;
    username: string;
    displayName: string;
    avatar: string;
    status: string;
    fullName: string;
    createdAt: string;
  };
  lastMessage: LastMessageType | null;
}

export interface CountStatusFriendsResponse {
  sent: number;
  received: number;
  accepted: number;
}

/**
 * Hành động xảy ra với lời mời kết bạn.
 *
 * - `accepted`  → B đồng ý lời mời của A.
 * - `rejected`  → B từ chối lời mời của A.
 * - `cancelled` → A hủy lời mời đã gửi cho B.
 */
export type FriendRequestAction = "accepted" | "rejected" | "cancelled";

/**
 * Payload dùng chung cho mọi biến động của lời mời kết bạn.
 *
 * Quy ước: `friendId` / `friendName` / `friendAvatar` LUÔN mang nghĩa
 * **"đối tác của lời mời"** — tức là người KHÁC với user đang nhận event.
 * Nhờ vậy client không cần tự suy ra ai là ai, cũng không cần check actorId.
 */
export interface FriendRequestPayload {
  /** Id của đối tác (người còn lại trong lời mời) */
  friendId: string;
  /** Tên hiển thị của đối tác */
  friendName: string;
  /** Avatar của đối tác */
  friendAvatar: string | null;
  /** Hành động vừa xảy ra — "PENDING" cho lúc mới gửi */
  action: FriendRequestAction | "PENDING";
}
