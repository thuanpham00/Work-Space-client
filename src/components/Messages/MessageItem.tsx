import { useState } from "react";
import { Tooltip } from "antd";
import { FileText, Pin, Reply } from "lucide-react";
import styles from "./MessageItem.module.scss";
import { formatMessageTimeShort } from "../../utils/utils";
import type { Message, MessageReaction } from "../../types/message.type";
import type { EmojiType } from "../../types/emoji.type";
import AvatarFallback from "../AvatarFallback/AvatarFallback";
import MessageAttachments from "../MessageAttachments/MessageAttachments";
import MessageActions from "./MessageActions";
import { useUserStore } from "../../store/userStore";

export type { MessageReaction };

/** Số người hiện tên trong tooltip trước khi gộp thành "+N người khác". */
const TOOLTIP_MAX_NAMES = 5;

function ReactionTooltipContent({ reaction }: { reaction: MessageReaction }) {
  const myId = useUserStore((state) => state.user?.id);
  const names = reaction.users.map((user) =>
    // Chính mình → "Bạn" cho thân thiện, đồng bộ với tên người gửi ở đầu tin nhắn.
    user.id === myId ? "Bạn" : user.fullName?.trim() || user.username?.trim() || "Người dùng",
  );
  const shown = names.slice(0, TOOLTIP_MAX_NAMES);
  const rest = names.length - shown.length;

  return (
    <div>
      {shown.map((name, index) => (
        <div key={`${name}-${index}`}>{name}</div>
      ))}
      {rest > 0 && <div>+{rest} người khác</div>}
      <div style={{ opacity: 0.7 }}>{reaction.reactedByMe ? "Bấm để bỏ cảm xúc" : "Bấm để thả cảm xúc"}</div>
    </div>
  );
}

type ReplyAttachmentItem = { id?: string; fileName: string; fileUrl: string; mimeType: string };

function ReplyPreviewContent({
  author,
  text,
  attachments,
}: {
  author: string | null;
  text: string;
  attachments: ReplyAttachmentItem[];
}) {
  const images = attachments.filter((item) => item.mimeType?.startsWith("image/"));
  const file = attachments.find((item) => !item.mimeType?.startsWith("image/"));
  const hasAttachment = images.length > 0 || Boolean(file);

  return (
    <>
      <span className={styles.replyPreviewHeader}>
        <Reply size={12} className={styles.replyPreviewIcon} />
        {author && <span className={styles.replyPreviewAuthor}>{author}</span>}
        {text && <span className={styles.replyPreviewText}>{text}</span>}
      </span>
      {hasAttachment && (
        <span className={styles.replyPreviewAttachment}>
          {images.length > 0 && (
            <span className={styles.replyPreviewThumbnails}>
              {images.map((image) => (
                <img
                  key={image.id ?? image.fileName}
                  src={image.fileUrl}
                  alt={image.fileName}
                  className={styles.replyPreviewThumbnail}
                />
              ))}
            </span>
          )}
          {file && (
            <>
              <FileText size={14} className={styles.replyPreviewFileIcon} />
              <span className={styles.replyPreviewFileName}>{file.fileName}</span>
            </>
          )}
        </span>
      )}
    </>
  );
}

interface Props {
  msg: Message;
  isMe: boolean;
  isGrouped: boolean;
  accentDM: string;
  reactions: MessageReaction[];
  isPinned: boolean;
  isHovered?: boolean;
  onReact: (messageId: string, emoji: EmojiType) => void;
  onReply: (msg: Message) => void;
  onForward: (msg: Message) => void;
  onPin: (msg: Message) => void;
  onEdit: (msg: Message) => void;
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
  onEdit,
  onMenuAction,
}: Props) {
  const [hovered, setHovered] = useState(false);
  const myId = useUserStore((state) => state.user?.id);

  const nickname = msg.sender?.nickname?.trim();
  const displayName =
    nickname || msg.sender?.fullName?.trim() || msg.sender?.username?.trim() || "Người dùng";

  const isRecalled = Boolean(msg.deletedAt);
  const hasAttachments = Boolean(msg.attachments?.length);

  // Tin gốc của reply: nếu chính mình gửi thì hiện "Bạn" cho đồng bộ với tên người gửi ở đầu tin.
  const replyPreviewAuthor = msg.replyTo
    ? msg.replyTo.senderId === myId
      ? "Bạn"
      : msg.replyTo.sender.fullName?.trim() ||
        msg.replyTo.sender.username?.trim() ||
        "Người dùng"
    : null;

  // Đính kèm của tin gốc: ảnh → thumbnail, file → tên file.
  const replyAttachments = msg.replyTo?.attachments ?? [];
  const hasReplyAttachment = replyAttachments.length > 0;
  const replyPreviewText = msg.replyTo
    ? msg.replyTo.deletedAt
      ? "Tin nhắn gốc đã bị xóa"
      : msg.replyTo.content?.trim() || (hasReplyAttachment ? "" : "[Tệp đính kèm]")
    : msg.replyToId
      ? "Tin nhắn gốc đã bị xóa"
      : "";
  const hasReplyPreview = !isRecalled && Boolean(msg.replyTo || msg.replyToId);

  const handleReact = (emoji: EmojiType) => onReact(msg.id, emoji);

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

        {isRecalled ? (
          <div className={styles.recalled}>Tin nhắn đã được thu hồi</div>
        ) : (
          <>
            {msg.content ? (
              hasReplyPreview ? (
                <div
                  className={`${styles.contentBubble} ${isMe ? styles.bubbleMine : ""}`}
                  style={{ backgroundColor: isMe ? accentDM : "var(--color-bg-secondary)" }}
                >
                  <div
                    className={`${styles.replyPreview} ${isMe ? styles.replyPreviewOnAccent : ""} ${
                      replyPreviewText === "Tin nhắn gốc đã bị xóa" ? ` ${styles.replyPreviewDeleted}` : ""
                    }`}
                    title={
                      replyPreviewAuthor
                        ? `${replyPreviewAuthor}${replyPreviewText ? `: ${replyPreviewText}` : ""}`
                        : replyPreviewText
                    }
                  >
                    <ReplyPreviewContent
                      author={replyPreviewAuthor}
                      text={replyPreviewText}
                      attachments={msg.replyTo?.deletedAt ? [] : replyAttachments}
                    />
                  </div>
                  <span className={styles.textContent}>{msg.content}</span>
                </div>
              ) : (
                <div
                  className={`${styles.text} ${isMe ? styles.bubbleMine : ""}`}
                  style={{ backgroundColor: isMe ? accentDM : "var(--color-bg-secondary)" }}
                >
                  {msg.content}
                </div>
              )
            ) : (
              hasReplyPreview && (
                <div
                  className={`${styles.replyPreview} ${styles.replyPreviewStandalone} ${
                    replyPreviewText === "Tin nhắn gốc đã bị xóa" ? ` ${styles.replyPreviewDeleted}` : ""
                  }`}
                  title={
                      replyPreviewAuthor
                        ? `${replyPreviewAuthor}${replyPreviewText ? `: ${replyPreviewText}` : ""}`
                        : replyPreviewText
                    }
                >
                  <ReplyPreviewContent
                    author={replyPreviewAuthor}
                    text={replyPreviewText}
                    attachments={msg.replyTo?.deletedAt ? [] : replyAttachments}
                  />
                </div>
              )
            )}

            {hasAttachments && <MessageAttachments attachments={msg.attachments} />}
          </>
        )}

        {!isRecalled && reactions.length > 0 && (
          <div className={styles.reactionRow}>
            {reactions.map((reaction) => (
              <Tooltip
                key={reaction.unified}
                title={<ReactionTooltipContent reaction={reaction} />}
                mouseEnterDelay={0.4}
              >
                <button
                  type="button"
                  className={`${styles.reactionChip} ${
                    reaction.reactedByMe ? styles.reactionChipActive : ""
                  }`}
                  onClick={() =>
                    handleReact({
                      unified: reaction.unified,
                      emoji: reaction.emoji,
                      shortcode: reaction.shortcode,
                    })
                  }
                >
                  <span className={styles.reactionEmoji}>{reaction.emoji}</span>
                  <span className={styles.reactionCount}>{reaction.count}</span>
                </button>
              </Tooltip>
            ))}
          </div>
        )}
      </div>

      {hovered && !isRecalled && (
        <MessageActions
          isMe={isMe}
          content={msg.content}
          isPinned={isPinned}
          onReact={handleReact}
          onReply={() => onReply(msg)}
          onForward={() => onForward(msg)}
          onPin={() => onPin(msg)}
          onEdit={() => onEdit(msg)}
          onMenuAction={(action) => onMenuAction(msg, action)}
        />
      )}
    </div>
  );
}
