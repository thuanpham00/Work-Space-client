import { useMemo } from "react";
import styles from "./MessageConfig.module.scss";
import { useUserStore } from "../../store/userStore";
import type { UserType } from "../../types/user.type";

export interface MessageConfigPayload {
  action: string;
  /** Người gửi tin nhắn bị ghim / bỏ ghim. */
  targetUserName?: string;
  targetUsername?: string;
  targetNickname?: string;
  targetUserId?: string;
  targetMessageId?: string;
  /** Biệt danh của người thực hiện hành động (fullName / username lấy từ `sender`). */
  actorNickname?: string;
}

interface MessageConfigProps {
  config: MessageConfigPayload;
  sender: UserType;
}

const getLastName = (fullName?: string) => {
  if (!fullName?.trim()) return "-";
  const parts = fullName.trim().split(" ");
  return parts[parts.length - 1];
};

/**
 * Tên hiển thị của một user.
 * Ưu tiên nickname (biệt danh trong channel) → fullName → username.
 */
const getDisplayName = (params: {
  nickname?: string;
  fullName?: string;
  username?: string;
}) => {
  const nickname = params.nickname?.trim();
  if (nickname) return nickname;

  const fullName = params.fullName?.trim();
  if (fullName) return getLastName(fullName);

  const username = params.username?.trim();
  if (username) return username;

  return "Người dùng";
};

const buildNicknameMessage = ({
  isMe,
  isTargetMe,
  senderName,
  targetName,
  nickname,
}: {
  isMe: boolean;
  isTargetMe: boolean;
  senderName: string;
  targetName: string;
  nickname?: string;
}) => {
  const isRemoving = !nickname?.trim();

  if (isRemoving) {
    if (isMe && isTargetMe) return "Bạn đã xóa biệt danh của bạn";
    if (isMe && !isTargetMe) return `Bạn đã xóa biệt danh của ${targetName}`;
    if (isTargetMe) return `${senderName} đã xóa biệt danh của bạn`;
    return `${senderName} đã xóa biệt danh của ${targetName}`;
  }

  if (isMe && isTargetMe) return `Bạn đã đặt biệt danh cho bạn là ${nickname}`;
  if (isMe && !isTargetMe) return `Bạn đã đặt biệt danh cho ${targetName} là ${nickname}`;
  if (isTargetMe) return `${senderName} đã đặt biệt danh cho bạn là ${nickname}`;
  return `${senderName} đã đặt biệt danh cho ${targetName} là ${nickname}`;
};

/**
 * Câu thông báo khi ghim / bỏ ghim tin nhắn.
 *
 * `isMe` = người đọc là người thực hiện hành động.
 * `isTargetMe` = người đọc là người gửi tin nhắn bị ghim.
 */
const buildPinMessage = ({
  isMe,
  isTargetMe,
  senderName,
  targetName,
  isPin,
}: {
  isMe: boolean;
  isTargetMe: boolean;
  senderName: string;
  targetName: string;
  isPin: boolean;
}) => {
  const verb = isPin ? "đã ghim tin nhắn" : "đã bỏ ghim tin nhắn";

  if (isMe) return `Bạn ${verb} của ${isTargetMe ? "bạn" : targetName}`;
  return `${senderName} ${verb} của ${isTargetMe ? "bạn" : targetName}`;
};

export default function MessageConfig({ config, sender }: MessageConfigProps) {
  const userId = useUserStore((state) => state.user?.id);

  const contentMessage = useMemo(() => {
    const isMe = sender.id === userId;
    const isTargetMe = config.targetUserId === userId;

    // Tên người thực hiện hành động: ưu tiên nickname trong channel (do backend gửi),
    // fallback sang nickname/fullName/username của `sender`.
    const senderName = getDisplayName({
      nickname: config.actorNickname ?? sender.nickname,
      fullName: sender.fullName,
      username: sender.username,
    });

    const targetName = getLastName(config.targetUserName);

    if (config.action === "channel_settings_updated") {
      return isMe
        ? "Bạn đã cập nhật tuỳ chỉnh đoạn chat"
        : `${senderName} đã cập nhật tuỳ chỉnh đoạn chat`;
    }

    if (config.action === "channel_nicknames_updated") {
      return buildNicknameMessage({
        isMe,
        isTargetMe,
        senderName,
        targetName,
        nickname: config.targetNickname,
      });
    }

    if (config.action === "message_pinned" || config.action === "message_unpinned") {
      const target = getDisplayName({
        nickname: config.targetNickname,
        fullName: config.targetUserName,
        username: config.targetUsername,
      });

      return buildPinMessage({
        isMe,
        isTargetMe,
        senderName,
        targetName: target,
        isPin: config.action === "message_pinned",
      });
    }

    return "";
  }, [config, sender, userId]);

  if (!contentMessage) return null;

  return <div className={styles.messageConfig}>{contentMessage}</div>;
}
