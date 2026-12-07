import type { Attachment } from "./attachment.type";
import type { UserType } from "./user.type";

export type TypeDisplayMessage = "emoji" | "gif" | "file";

export type Message = {
  id: string;
  channelId: string;
  senderId: string;
  content: string;
  messageType: string;
  replyToId?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: UserType;
  isPinned: boolean;
  sender: UserType;
  attachments: Attachment[];
};

/**
 * Tin nhắn đã ghim trong 1 channel.
 *
 * - Shape GIỐNG HỆT API messages (`GET /channels/:id/messages`)
 *   → client tái dùng được component hiển thị tin nhắn cho danh sách ghim.
 * - Nội dung lấy từ message HIỆN TẠI (server luôn join message hiện tại)
 *   → tin nhắn bị sửa sau khi ghim vẫn hiện nội dung mới.
 * - Bổ sung metadata ghim: `pinnedId`, `pinnedBy`, `pinnedAt`, `pinnedByUser`.
 */
export type PinnedMessage = Message & {
  /** Id của record trong bảng pinned_messages */
  pinnedId: string;
  /** Người thực hiện ghim */
  pinnedBy: string;
  pinnedAt: string;
  pinnedByUser: {
    id: string;
    username: string | null;
    avatar: string | null;
    fullName: string | null;
  };
};

export const messageType = {
  CONFIG: "CONFIG",
  TEXT: "TEXT",
  FILE: "FILE",
  IMAGE: "IMAGE",
  EMOJI: "EMOJI",
};

export type MessageType = (typeof messageType)[keyof typeof messageType];

export type LastMessageType = {
  id: string;
  channelId: string;
  senderId: string;
  content: string;
  messageType: string;
  replyToId: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string;
  sender: {
    id: string;
    username: string;
    displayName: string;
    avatar: string;
    status: string;
    fullName: string;
  };
};
