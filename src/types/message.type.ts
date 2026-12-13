import type { Attachment } from "./attachment.type";
import type { UserType } from "./user.type";

export type TypeDisplayMessage = "emoji" | "gif" | "file";

export type MessageReaction = {
  /** Ký tự emoji để render, vd "👍" */
  emoji: string;
  /** Canonical key (codepoint hex lowercase), vd "1f44d" */
  unified: string;
  /** Shortcode chính, vd "+1" */
  shortcode: string;
  /** Số người đã thả emoji này */
  count: number;
  /** Danh sách id user đã thả */
  userIds: string[];
  /** Thông tin người đã thả (để tooltip "ai thả cảm xúc này") */
  users: {
    id: string;
    fullName: string | null;
    username: string | null;
    avatar: string | null;
  }[];
  /** User đang đăng nhập đã thả emoji này chưa */
  reactedByMe: boolean;
};

export type Message = {
  id: string;
  channelId: string;
  senderId: string;
  content: string;
  messageType: string;
  replyToId?: string;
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
