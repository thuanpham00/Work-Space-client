import { useState } from "react";
import { Dropdown, notification, Popover, Tooltip } from "antd";
import type { MenuProps } from "antd";
import { Forward, Laugh, MoreHorizontal, Reply } from "lucide-react";
import EmojiPicker, { Theme, type EmojiClickData } from "emoji-picker-react";
import { useBaseStore } from "../../store/baseStore";
import styles from "./MessageActions.module.scss";
import { useUserStore } from "../../store/userStore";

interface Props {
  isMe: boolean;
  content: string;
  isPinned: boolean;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onForward: () => void;
  onPin: () => void;
  onMenuAction: (action: string) => void;
}

export default function MessageActions({
  isMe,
  content,
  isPinned,
  onReact,
  onReply,
  onForward,
  onPin,
  onMenuAction,
}: Props) {
  const isDark = useBaseStore((state) => state.isDarkMode);
  const [pickerOpen, setPickerOpen] = useState(false);
  const emojis = useUserStore((state) => state.emojis);

  const menuItems: MenuProps["items"] = [
    ...(isMe
      ? [
          { key: "edit", label: "Chỉnh sửa tin nhắn" },
          { key: "delete", label: "Xóa tin nhắn", danger: true },
        ]
      : []),
    ...(isPinned
      ? [{ key: "unpin", label: "Bỏ ghim tin nhắn", onClick: onPin }]
      : [{ key: "pin", label: "Ghim tin nhắn", onClick: onPin }]),
    {
      key: "copy",
      label: "Sao chép nội dung",
      onClick: () => {
        navigator.clipboard.writeText(content);
        notification.success({
          message: "Đã sao chép",
          duration: 4,
        });
      },
    },
  ];

  const handleEmojiClick = (emojiData: EmojiClickData) => {
    onReact(emojiData.emoji);
    setPickerOpen(false);
  };

  return (
    <div className={styles.actionBar} onClick={(e) => e.stopPropagation()}>
      <div className={styles.quickEmojiRow}>
        {emojis.map((emoji) => (
          <Tooltip key={emoji.unified} title={`Thả cảm xúc ${emoji.emoji}`} mouseEnterDelay={0.4}>
            <button
              type="button"
              className={styles.quickEmoji}
              // onClick={() => onReact(emoji)}
              aria-label={`Thả cảm xúc ${emoji.emoji}`}
            >
              {emoji.emoji}
            </button>
          </Tooltip>
        ))}
      </div>

      <span className={styles.divider} />

      <Popover
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        trigger="click"
        placement="topRight"
        arrow={false}
        overlayClassName={styles.pickerOverlay}
        content={
          <EmojiPicker
            width={300}
            height={340}
            skinTonesDisabled
            lazyLoadEmojis
            theme={isDark ? Theme.DARK : Theme.LIGHT}
            onEmojiClick={handleEmojiClick}
            previewConfig={{ showPreview: false }}
          />
        }
      >
        <Tooltip title="Thêm cảm xúc" mouseEnterDelay={0.4}>
          <button type="button" className={styles.actionButton} aria-label="Thêm cảm xúc">
            <Laugh size={18} />
          </button>
        </Tooltip>
      </Popover>

      <Tooltip title="Trả lời" mouseEnterDelay={0.4}>
        <button type="button" className={styles.actionButton} onClick={onReply} aria-label="Trả lời">
          <Reply size={18} />
        </button>
      </Tooltip>

      <Tooltip title="Chuyển tiếp" mouseEnterDelay={0.4}>
        <button type="button" className={styles.actionButton} onClick={onForward} aria-label="Chuyển tiếp">
          <Forward size={18} />
        </button>
      </Tooltip>

      <Dropdown
        trigger={["click"]}
        placement="bottomRight"
        menu={{
          items: menuItems,
          onClick: ({ key }) => {
            if (key === "pin" || key === "unpin") return;
            onMenuAction(String(key));
          },
        }}
      >
        <button type="button" className={styles.actionButton} aria-label="Thêm">
          <MoreHorizontal size={18} />
        </button>
      </Dropdown>
    </div>
  );
}
