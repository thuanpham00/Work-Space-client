/* eslint-disable @typescript-eslint/no-unused-vars */
import { forwardRef, useEffect, useState } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import { useMutation } from "react-query";
import { compareMessageTime } from "../../utils/utils";
import styles from "./Messages.module.scss";
import { messageType, type Message } from "../../types/message.type";
import ForwardMessageModal from "../ForwardMessageModal/ForwardMessageModal";
import { useUserStore } from "../../store/userStore";
import { useChannelStore } from "../../store/channelStore";
import { channelApi } from "../../apis/channel.api";
import HeadChat, { type HeadChatProps } from "./HeadChat";
import MessageConfig, { type MessageConfigPayload } from "./MessageConfig";
import MessageItem from "./MessageItem";
import useMessageReactions from "../../Hooks/local/useMessageReactions";
import Loading from "../Loading/Loading";
import type { UserType } from "../../types/user.type";
import type { Pagination } from "../../types/query.type";

interface Props {
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  pagination: Pagination;
  fetchConversationDataMore: () => void;
  accentDM: string;
  backgroundUrl?: string;
  emptyState?: HeadChatProps;
  children?: React.ReactNode;
  highlightMessageId?: string | null;
  isLoading: boolean;
  onEdit?: (msg: Message) => void;
  onReply?: (msg: Message) => void;
}

const MESSAGES_SCROLLABLE_ID = "messagesScrollableDiv";

const BACKGROUND_OVERLAY = "linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.35))";

const Messages = forwardRef<HTMLDivElement, Props>(
  (
    {
      messages,
      setMessages,
      pagination,
      fetchConversationDataMore,
      accentDM,
      backgroundUrl,
      emptyState,
      children,
      highlightMessageId = null,
      isLoading,
      onEdit,
      onReply,
    },
    _,
  ) => {
    const user = useUserStore((state) => state.user);
    const channelId = useChannelStore((state) => state.channelId);
    const hasMessages = messages.length > 0;
    // totalPages = 0 (channel chưa có tin lúc fetch, hoặc vừa xóa hết) coi như đã load hết:
    // tin đang có là toàn bộ lịch sử → HeadChat vẫn hiện khi gửi tin đầu tiên.
    const hasLoadedAllMessages = pagination.page >= Math.max(pagination.totalPages, 1);
    const showChannelHead = Boolean(emptyState && (!hasMessages || hasLoadedAllMessages));
    // Chỉ chặn cả khung chat khi đang tải trang đầu tiên (chưa có tin nhắn nào).
    // Khi đã có tin nhắn (load thêm trang cũ / realtime) thì giữ nguyên danh sách để không bị nhấp nháy.
    const showLoading = isLoading && !hasMessages;

    // Optimistic + debounce cho cảm xúc; state nằm ngay trong `messages[].reactions`
    // → API messages, socket và optimistic cùng ghi vào 1 chỗ.
    const { react: handleReact } = useMessageReactions({ messages, setMessages });
    const [isHoverMessage, setIsHoverMessage] = useState(false);
    const [forwardSource, setForwardSource] = useState<Message | null>(null);

    const trimmedBackgroundUrl = backgroundUrl?.trim();
    const hasBackground = Boolean(trimmedBackgroundUrl);

    const backgroundStyle = hasBackground
      ? {
          backgroundImage: `${BACKGROUND_OVERLAY}, url("${trimmedBackgroundUrl}")`,
          backgroundPosition: "center",
          backgroundSize: "cover",
          backgroundRepeat: "no-repeat",
        }
      : undefined;

    const pinMutation = useMutation<
      unknown,
      unknown,
      { targetChannelId: string; messageId: string; pin: boolean }
    >({
      mutationFn: ({ targetChannelId, messageId, pin }) =>
        pin
          ? channelApi.pinMessage(targetChannelId, messageId)
          : channelApi.unpinMessage(targetChannelId, messageId),
    });

    const recallMutation = useMutation<unknown, unknown, { targetChannelId: string; messageId: string }>({
      mutationFn: ({ targetChannelId, messageId }) => channelApi.recallMessage(targetChannelId, messageId),
    });

    const handleReply = (msg: Message) => {
      onReply?.(msg);
    };

    const handleForward = (msg: Message) => {
      if (msg.messageType === messageType.CONFIG || msg.deletedAt) return;
      setForwardSource(msg);
    };

    const handleMenuAction = (msg: Message, action: string) => {
      if (action === "delete") {
        if (!channelId) return;

        setMessages((prev) => prev.filter((item) => item.id !== msg.id));

        recallMutation.mutate({ targetChannelId: channelId, messageId: msg.id });
        return;
      }
    };

    const handlePinMessage = (msg: Message) => {
      if (!channelId) return;

      const next = !msg.isPinned;

      pinMutation.mutate({ targetChannelId: channelId, messageId: msg.id, pin: next });
    };

    const handleEdit = (msg: Message) => {
      onEdit?.(msg);
    };

    useEffect(() => {
      if (!highlightMessageId) return;

      const targetMessage = messages.find((msg) => msg.id === highlightMessageId);
      if (!targetMessage) {
        setIsHoverMessage(false);
        return;
      }

      setIsHoverMessage(true);

      // Highlight tự tắt sau 2s (khớp với animation `highlight-fade` trong SCSS).
      const hoverTimeout = setTimeout(() => {
        setIsHoverMessage(false);
      }, 2000);

      return () => clearTimeout(hoverTimeout);
    }, [highlightMessageId, messages]);

    return (
      <div className={styles.messagesWrapper} style={backgroundStyle}>
        <div
          className={`${styles.messagesList} ${!hasMessages ? styles.messagesListEmpty : ""}`}
          id={MESSAGES_SCROLLABLE_ID}
        >
          {showLoading ? (
            <Loading tip="Đang tải..." size="default" />
          ) : !hasMessages && showChannelHead ? (
            <div className={styles.channelHead}>
              <HeadChat {...emptyState!} />
            </div>
          ) : (
            <InfiniteScroll
              dataLength={messages.length}
              next={fetchConversationDataMore}
              style={{
                display: "flex",
                flexDirection: "column-reverse",
                width: "100%",
                overflow: "visible",
              }}
              inverse
              hasMore={pagination.page < pagination.totalPages}
              loader={<div className={styles.loading}>Loading...</div>}
              scrollableTarget={MESSAGES_SCROLLABLE_ID}
            >
              {messages.map((msg, index) => {
                const nextMessage = messages[index + 1];
                const isSameUser = nextMessage?.sender?.id === msg.sender?.id;
                const isMe = msg.sender?.id === user?.id;
                const isSameTime = compareMessageTime(msg.createdAt, nextMessage?.createdAt);
                const isNotMessageConfig = msg.messageType === nextMessage?.messageType;

                const isMessageConfig = msg.messageType === messageType.CONFIG;

                if (isMessageConfig) {
                  return (
                    <MessageConfig
                      key={msg.id}
                      config={JSON.parse(msg.content) as MessageConfigPayload}
                      sender={msg.sender as UserType}
                    />
                  );
                }

                const isGrouped = isSameUser && isSameTime && isNotMessageConfig;

                return (
                  <MessageItem
                    key={msg.id}
                    msg={msg}
                    isMe={isMe}
                    isGrouped={isGrouped}
                    accentDM={accentDM}
                    reactions={msg.reactions ?? []}
                    isPinned={Boolean(msg.isPinned)}
                    isHovered={isHoverMessage && msg.id === highlightMessageId}
                    onReact={handleReact}
                    onReply={handleReply}
                    onForward={handleForward}
                    onPin={handlePinMessage}
                    onEdit={handleEdit}
                    onMenuAction={handleMenuAction}
                  />
                );
              })}

              {showChannelHead && (
                <div className={styles.channelHead}>
                  <HeadChat {...emptyState!} />
                </div>
              )}
            </InfiniteScroll>
          )}
        </div>

        {children}

        <ForwardMessageModal
          open={Boolean(forwardSource)}
          sourceMessage={forwardSource}
          onClose={() => setForwardSource(null)}
        />
      </div>
    );
  },
);

Messages.displayName = "Messages";

export default Messages;
