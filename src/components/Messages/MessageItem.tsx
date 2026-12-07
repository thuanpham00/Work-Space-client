import { useState } from "react";
import { Tooltip } from "antd";
import { Pin } from "lucide-react";
import styles from "./MessageItem.module.scss";
import { formatMessageTimeShort } from "../../utils/utils";
import type { Message } from "../../types/message.type";
import AvatarFallback from "../AvatarFallback/AvatarFallback";
import MessageAttachments from "../MessageAttachments/MessageAttachments";
import MessageActions from "./MessageActions";

export interface MessageReaction {
  emoji: string;
  count: number;
  reactedByMe: boolean;
}

interface Props {
  msg: Message;
  isMe: boolean;
  isGrouped: boolean;
  accentDM: string;
  reactions: MessageReaction[];
  isPinned: boolean;
  isHovered?: boolean;
  onReact: (messageId: string, emoji: string) => void;
  onReply: (msg: Message) => void;
  onForward: (msg: Message) => void;
  onPin: (msg: Message) => void;
  onMenuAction: (msg: Message, action: string) => void;
}

export default function MessageItem({
  msg,
  isMe,
  isGrouped,
  accentDM,
  reactions,
  isPinned,
  isHovered = false,
  onReact,
  onReply,
  onForward,
  onPin,
  onMenuAction,
}: Props) {
  const [hovered, setHovered] = useState(false);

  const nickname = msg.sender?.nickname?.trim();
  const displayName =
    nickname || msg.sender?.fullName?.trim() || msg.sender?.username?.trim() || "Người dùng";

  const hasAttachments = Boolean(msg.attachments?.length);

  const handleReact = (emoji: string) => onReact(msg.id, emoji);

  return (
    <div
      className={`${styles.messageRow} ${hovered ? styles.hovered : ""} ${isHovered ? styles.highlight : ""} ${isGrouped ? styles.grouped : ""}`}
      data-message-id={msg.id}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className={styles.gutter}>
        <div className={styles.avatarSlot}>
          {isGrouped ? null : (
            <AvatarFallback
              src={msg.sender?.avatar}
              alt={msg.sender?.fullName}
              size={40}
              showStatus={false}
            />
          )}
        </div>
      </div>

      <div className={styles.body}>
        {!isGrouped && (
          <div className={styles.metaRow}>
            <span className={styles.sender}>{isMe ? "Bạn" : displayName}</span>
            <span className={styles.timestamp}>{formatMessageTimeShort(msg.createdAt)}</span>
            {isPinned && (
              <Tooltip title="Tin nhắn đã ghim" mouseEnterDelay={0.4}>
                <span className={styles.pinIcon} aria-label="Tin nhắn đã ghim">
                  <Pin size={12} />
                </span>
              </Tooltip>
            )}
          </div>
        )}

        {msg.content && (
          <div
            className={styles.text}
            style={{
              backgroundColor: isMe ? accentDM : "var(--color-bg-secondary)",
              display: "inline-block",
            }}
          >
            {msg.content}
          </div>
        )}

        {hasAttachments && <MessageAttachments attachments={msg.attachments} />}

        {reactions.length > 0 && (
          <div className={styles.reactionRow}>
            {reactions.map((reaction) => (
              <Tooltip
                key={reaction.emoji}
                title={reaction.reactedByMe ? "Bỏ cảm xúc" : "Thả cảm xúc"}
                mouseEnterDelay={0.4}
              >
                <button
                  type="button"
                  className={`${styles.reactionChip} ${
                    reaction.reactedByMe ? styles.reactionChipActive : ""
                  }`}
                  onClick={() => handleReact(reaction.emoji)}
                >
                  <span className={styles.reactionEmoji}>{reaction.emoji}</span>
                  <span className={styles.reactionCount}>{reaction.count}</span>
                </button>
              </Tooltip>
            ))}
          </div>
        )}
      </div>

      {hovered && (
        <MessageActions
          isMe={isMe}
          content={msg.content}
          isPinned={isPinned}
          onReact={handleReact}
          onReply={() => onReply(msg)}
          onForward={() => onForward(msg)}
          onPin={() => onPin(msg)}
          onMenuAction={(action) => onMenuAction(msg, action)}
        />
      )}
    </div>
  );
}
