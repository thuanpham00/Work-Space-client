import { useState } from "react";
import { App, Button, Image, Popover, Spin, Tooltip } from "antd";
import { ArrowUp, Pin, PinOff } from "lucide-react";
import { useMutation, useQuery } from "react-query";
import styles from "./PinnedMessages.module.scss";
import { channelApi } from "../../apis/channel.api";
import type { PinnedMessage } from "../../types/message.type";
import { formatMessageTimeShort } from "../../utils/utils";
import AvatarFallback from "../AvatarFallback/AvatarFallback";
import { isImageAttachment } from "../MessageAttachments/attachment.utils";

interface Props {
  channelId: string;
  onJumpToMessage?: (messageId: string) => void;
}

const THUMBNAIL_SIZE = 32;

const THUMBNAIL_IMAGE_STYLE: React.CSSProperties = {
  width: THUMBNAIL_SIZE,
  height: THUMBNAIL_SIZE,
  objectFit: "contain",
};

const getImageAttachments = (pin: PinnedMessage) =>
  (pin.attachments ?? []).filter((attachment) => isImageAttachment(attachment.mimeType));

export default function PinnedMessages({ channelId, onJumpToMessage }: Props) {
  const [open, setOpen] = useState(false);
  const { notification } = App.useApp();

  const { data, isFetching } = useQuery({
    queryKey: ["pinnedMessages", channelId],
    queryFn: () => channelApi.getPinnedMessages(channelId),
    enabled: Boolean(channelId),
    staleTime: 30 * 1000,
  });

  const unpinMutation = useMutation({
    mutationFn: ({ targetChannelId, messageId }: { targetChannelId: string; messageId: string }) =>
      channelApi.unpinMessage(targetChannelId, messageId),
    onSuccess: () => {
      notification.success({ message: "Đã bỏ ghim tin nhắn", placement: "topRight" });
    },
  });

  const handleUnpin = (pin: PinnedMessage) => {
    unpinMutation.mutate({ targetChannelId: channelId, messageId: pin.id });
  };

  const handleJump = (pin: PinnedMessage) => {
    onJumpToMessage?.(pin.id);
    setOpen(false);
  };

  const pinnedMessages = (data?.data?.data?.messages ?? []) as PinnedMessage[];

  const panelContent = (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <span className={styles.panelTitle}>Tin nhắn đã ghim</span>
        {pinnedMessages.length > 0 && <span className={styles.panelCount}>{pinnedMessages.length}</span>}
      </div>

      {isFetching ? (
        <div className={styles.loading}>
          <Spin size="small" />
        </div>
      ) : pinnedMessages.length === 0 ? (
        <div className={styles.emptyState}>Chưa có tin nhắn nào được ghim</div>
      ) : (
        <div className={styles.list}>
          {pinnedMessages.map((pin) => {
            const images = getImageAttachments(pin);

            return (
              <div key={pin.id} className={styles.item}>
                <AvatarFallback
                  src={pin.sender.avatar}
                  alt={pin.sender.fullName ?? pin.sender.username ?? "?"}
                  size={32}
                  showStatus={false}
                />

                <div className={styles.itemBody}>
                  <div className={styles.itemHeader}>
                    <span className={styles.itemSender}>
                      {pin.sender.fullName ?? pin.sender.username ?? "Người dùng"}
                    </span>
                    <span className={styles.itemTime}>{formatMessageTimeShort(pin.createdAt)}</span>

                    {/* Nút hành động — chỉ hiện khi hover dòng tin nhắn. */}
                    <div className={styles.itemActions}>
                      <Tooltip title="Chuyển tới tin nhắn" mouseEnterDelay={0.3}>
                        <button
                          type="button"
                          className={styles.actionButton}
                          onClick={() => handleJump(pin)}
                          aria-label="Chuyển tới tin nhắn"
                        >
                          <ArrowUp size={14} />
                        </button>
                      </Tooltip>

                      <Tooltip title="Bỏ ghim" mouseEnterDelay={0.3}>
                        <button
                          type="button"
                          className={styles.actionButton}
                          onClick={() => handleUnpin(pin)}
                          aria-label="Bỏ ghim tin nhắn"
                          disabled={unpinMutation.isLoading}
                        >
                          <PinOff size={14} />
                        </button>
                      </Tooltip>
                    </div>
                  </div>

                  <div className={styles.itemContent}>
                    {pin.content || <span className={styles.itemNoContent}>Tin nhắn không có nội dung</span>}
                  </div>

                  {images.length > 0 && (
                    <div className={styles.imageRow}>
                      {images.map((attachment) => (
                        <Image
                          key={attachment.id}
                          src={attachment.fileUrl}
                          alt={attachment.fileName}
                          // `styles.image` chỉ áp cho thẻ <img> — KHÔNG dùng `rootClassName`
                          // vì antd gán rootClassName cho cả preview root → preview bị giới hạn
                          // 32x32 nên ảnh nhảy về góc trái màn hình.
                          styles={{ image: THUMBNAIL_IMAGE_STYLE }}
                          preview={{ src: attachment.fileUrl }}
                        />
                      ))}
                    </div>
                  )}

                  <div className={styles.itemMeta}>
                    <Pin size={11} />
                    <span>
                      Ghim bởi {pin.pinnedByUser.fullName ?? pin.pinnedByUser.username ?? "Người dùng"} ·{" "}
                      {formatMessageTimeShort(pin.pinnedAt)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <Popover
      content={panelContent}
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={setOpen}
      arrow={false}
      overlayClassName={styles.popoverOverlay}
      styles={{
        container: { padding: 0, background: "transparent", boxShadow: "none" },
        content: { padding: 0 },
      }}
    >
      <Tooltip title="Tin nhắn đã ghim">
        <Button
          type="text"
          className={styles.swMemberBtn}
          onClick={() => setOpen(true)}
          aria-label="Tin nhắn đã ghim"
        >
          <Pin size={20} />
        </Button>
      </Tooltip>
    </Popover>
  );
}
