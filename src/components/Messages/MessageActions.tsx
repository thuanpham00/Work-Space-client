import { useState } from "react";
import { App, Dropdown, Popover, Tooltip } from "antd";
import type { MenuProps } from "antd";
import { Forward, Laugh, MoreHorizontal, Reply } from "lucide-react";
import EmojiPicker, { Theme, type EmojiClickData } from "emoji-picker-react";
import { useBaseStore } from "../../store/baseStore";
import styles from "./MessageActions.module.scss";
import { useUserStore } from "../../store/userStore";
import { toEmojiType, type EmojiType } from "../../types/emoji.type";

interface Props {
  isMe: boolean;
  content: string;
  isPinned: boolean;
  onReact: (emoji: EmojiType) => void;
  onReply: () => void;
  onForward: () => void;
  onPin: () => void;
  onEdit: () => void;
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
  onEdit,
  onMenuAction,
}: Props) {
  const isDark = useBaseStore((state) => state.isDarkMode);

  const { modal, notification } = App.useApp();
  const [pickerOpen, setPickerOpen] = useState(false);
  const emojis = useUserStore((state) => state.emojis);

  const confirmRecall = () => {
    modal.confirm({
      title: "Thu hồi tin nhắn?",
      content: "Tin nhắn sẽ bị gỡ với tất cả mọi người và không thể khôi phục.",
      okText: "Thu hồi",
      cancelText: "Huỷ",
      okButtonProps: { danger: true },
      onOk: () => onMenuAction("delete"),
    });
  };

  const menuItems: MenuProps["items"] = [
    ...(isMe
      ? [
          { key: "edit", label: "Chỉnh sửa tin nhắn", onClick: onEdit },
          { key: "delete", label: "Xóa tin nhắn", danger: true, onClick: confirmRecall },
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
    onReact(toEmojiType(emojiData));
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
              onClick={() => onReact(emoji)}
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
        }}
      >
        <button type="button" className={styles.actionButton} aria-label="Thêm">
          <MoreHorizontal size={18} />
        </button>
      </Dropdown>
    </div>
  );
}
