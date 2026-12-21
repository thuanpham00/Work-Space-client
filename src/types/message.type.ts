import type { Attachment } from "./attachment.type";
import type { UserType } from "./user.type";

export type TypeDisplayMessage = "emoji" | "gif" | "file";

export type MessageReaction = {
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
};

/** Bản rút gọn của tin gốc đính kèm vào tin reply. */
export type ReplyMessagePreview = {
  id: string;
  senderId: string;
  content: string | null;
  messageType: string;
  deletedAt: string | null;
  /** Đính kèm rút gọn để render thumbnail ảnh / tên file trong reply preview. */
  attachments?: {
    id: string;
    fileName: string;
    fileUrl: string;
    mimeType: string;
  }[];
  sender: {
    id: string;
    fullName: string | null;
    username: string | null;
  };
};

export type Message = {
  id: string;
  channelId: string;
  senderId: string;
  content: string;
  messageType: string;
  replyToId?: string;
  /** Tin gốc (null nếu không phải reply hoặc tin gốc đã bị xoá cứng). */
  replyTo?: ReplyMessagePreview | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  isPinned: boolean;
  sender: UserType;
  attachments: Attachment[];
  reactions: MessageReaction[];
};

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
