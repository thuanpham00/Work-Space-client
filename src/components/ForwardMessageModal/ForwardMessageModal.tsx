import { useState } from "react";
import { Modal } from "antd";
import { useQuery, useQueryClient } from "react-query";
import { Forward, Hash, Lock, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { channelApi } from "../../apis/channel.api";
import { useBaseStore } from "../../store/baseStore";
import { modeListFriend, useChannelStore } from "../../store/channelStore";
import AvatarFallback from "../AvatarFallback/AvatarFallback";
import type { Message } from "../../types/message.type";
import type { ForwardTargetChannel, ForwardTargetFriend } from "../../types/channel.type";
import styles from "./ForwardMessageModal.module.scss";

const FORWARD_ACK_TIMEOUT_MS = 3000;

interface ForwardMessageModalProps {
  open: boolean;
  sourceMessage: Message | null;
  onClose: () => void;
}

export default function ForwardMessageModal({ open, sourceMessage, onClose }: ForwardMessageModalProps) {
  const [sendingKey, setSendingKey] = useState<string | null>(null);
  const socket = useBaseStore((state) => state.socket);
  const chooseChannelFriend = useChannelStore((state) => state.chooseChannelFriend);
  const chooseChannelWorkspace = useChannelStore((state) => state.chooseChannelWorkspace);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["forwardTargets"],
    queryFn: () => channelApi.getForwardTargets(),
    enabled: open,
    staleTime: 1000 * 60 * 2,
  });

  const friends = data?.data.data.friends ?? [];
  const channels = data?.data.data.channels ?? [];

  const handleClose = () => {
    if (sendingKey) return;
    setSendingKey(null);
    onClose();
  };

  /**
   * Gửi tin chuyển tiếp qua `send_message` (giống tin thường) và chờ ack từ server
   * (xác nhận đã lưu DB). Không phụ thuộc vào room / `receive_message` nên không
   * mất tin khi socket chưa kịp join room đích.
   */
  const sendToChannel = (
    channelId: string,
    content: string,
    messageType: string,
    attachments: Message["attachments"] = [],
    targetUserId?: string,
  ) => {
    if (!socket) return Promise.resolve(null);

    return new Promise<string | null>((resolve) => {
      let settled = false;
      const timer = setTimeout(() => finish(null), FORWARD_ACK_TIMEOUT_MS);

      function finish(resolvedChannelId: string | null) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(resolvedChannelId);
      }

      socket.emit(
        "send_message",
        {
          ...(channelId ? { channel_id: channelId } : { target_user_id: targetUserId }),
          content,
          message_type: messageType,
          // Chuyển tiếp lại attachment gốc (ảnh / file) với đúng shape Media mà server mong đợi.
          files: attachments.map((a) => ({
            name: a.fileName,
            url: a.fileUrl,
            type: a.mimeType,
            size: Number(a.fileSize) || 0,
          })),
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (ack: any) => finish(Boolean(ack?.ok)),
      );
    });
  };

  const goToTarget = (channelId: string, to: string) => {
    queryClient.invalidateQueries({ queryKey: ["messageChannel", channelId] });
    queryClient.invalidateQueries({ queryKey: ["attachmentsChannel", channelId] });
    setSendingKey(null);
    onClose();
    navigate(to);
  };

  const handleSelectFriend = async (friend: ForwardTargetFriend) => {
    if (!sourceMessage || sendingKey) return;
    setSendingKey(`friend:${friend.userId}`);

    const prevChannel = useChannelStore.getState();
    let channelId = friend.channelId ?? "";
    if (!channelId) {
      try {
        const res = await channelApi.getOrCreateDM(friend.userId);
        channelId = res.data.data.channelId ?? "";
      } catch {
        setSendingKey(null);
        return;
      }
    }

    const name = friend.displayName || friend.fullName || friend.username || "";
    // Chưa có DM → chọn đích ảo, tin chuyển tiếp đầu tiên mới tạo channel (ack trả channelId).
    chooseChannelFriend(channelId, name, modeListFriend.chat, channelId ? "" : friend.userId);

    const resolvedChannelId = await sendToChannel(
      channelId,
      sourceMessage.content,
      sourceMessage.messageType,
      sourceMessage.attachments,
      channelId ? undefined : friend.userId,
    );
    if (!resolvedChannelId) {
      useChannelStore.setState(prevChannel);
      setSendingKey(null);
      return;
    }
    queryClient.invalidateQueries({ queryKey: ["friendsChannels"] });
    goToTarget(resolvedChannelId, "/friends");
  };

  const handleSelectChannel = async (channel: ForwardTargetChannel) => {
    if (!sourceMessage || sendingKey) return;
    setSendingKey(`channel:${channel.channelId}`);

    const prevChannel = useChannelStore.getState();
    // Chọn đích trong store trước để useScrollMessage/useChannelSocket fetch đúng kênh.
    chooseChannelWorkspace(
      channel.workspaceId,
      channel.channelId,
      channel.name || "",
      channel.workspaceRole,
      channel.role,
      channel.isPrivate,
    );

    const ok = await sendToChannel(
      channel.channelId,
      sourceMessage.content,
      sourceMessage.messageType,
      sourceMessage.attachments,
    );
    if (!ok) {
      useChannelStore.setState(prevChannel);
      setSendingKey(null);
      return;
    }
    goToTarget(channel.channelId, `/workspaces/${channel.workspaceId}`);
  };

  const senderName = sourceMessage?.sender?.displayName || sourceMessage?.sender?.fullName || "";
  const isSystemOrDeleted =
    !sourceMessage || sourceMessage.messageType === "CONFIG" || Boolean(sourceMessage.deletedAt);
  const previewImages = (sourceMessage?.attachments ?? []).filter((a) => a.mimeType?.startsWith("image/"));

  return (
    <Modal
      open={open}
      onCancel={handleClose}
      footer={null}
      width={440}
      centered
      className={styles.forwardModal}
      closeIcon={<X size={18} />}
      destroyOnClose
      maskClosable={!sendingKey}
    >
      <div className={styles.modalBody}>
        <div className={styles.header}>
          <Forward size={18} />
          <span>Chuyển tiếp tin nhắn</span>
        </div>

        {sourceMessage && !isSystemOrDeleted && (
          <div className={styles.preview}>
            {senderName && <div className={styles.previewSender}>{senderName}</div>}
            {sourceMessage.content && <div className={styles.previewContent}>{sourceMessage.content}</div>}
            {previewImages.length > 0 && (
              <div className={styles.previewImages}>
                {previewImages.map((img) => (
                  <img
                    key={img.id}
                    src={img.fileUrl}
                    alt={img.fileName}
                    className={styles.previewImage}
                    loading="lazy"
                  />
                ))}
              </div>
            )}
          </div>
        )}

        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Bạn bè</h3>
          {isLoading ? (
            <div className={styles.empty}>Đang tải...</div>
          ) : friends.length === 0 ? (
            <div className={styles.empty}>Chưa có bạn bè</div>
          ) : (
            <div className={styles.list}>
              {friends.map((friend) => (
                <button
                  key={friend.userId}
                  type="button"
                  className={styles.item}
                  disabled={Boolean(sendingKey)}
                  onClick={() => handleSelectFriend(friend)}
                >
                  <AvatarFallback
                    src={friend.avatar}
                    alt={friend.username || friend.fullName || ""}
                    size={36}
                    showStatus={false}
                    className={styles.avatar}
                  />
                  <div className={styles.itemText}>
                    <span className={styles.itemName}>
                      {friend.displayName || friend.fullName || friend.username}
                    </span>
                    {friend.username && <span className={styles.itemSub}>@{friend.username}</span>}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Kênh &amp; Workspace</h3>
          {isLoading ? (
            <div className={styles.empty}>Đang tải...</div>
          ) : channels.length === 0 ? (
            <div className={styles.empty}>Chưa có kênh nào</div>
          ) : (
            <div className={styles.list}>
              {channels.map((channel) => (
                <button
                  key={channel.channelId}
                  type="button"
                  className={styles.item}
                  disabled={Boolean(sendingKey)}
                  onClick={() => handleSelectChannel(channel)}
                >
                  <div className={styles.channelIcon}>
                    {channel.isPrivate ? <Lock size={16} /> : <Hash size={16} />}
                  </div>
                  <div className={styles.itemText}>
                    <span className={styles.itemName}>{channel.name || "Kênh"}</span>
                    {channel.workspaceName && (
                      <span className={styles.workspaceBadge}>{channel.workspaceName}</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
