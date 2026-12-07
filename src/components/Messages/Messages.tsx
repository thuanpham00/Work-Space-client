/* eslint-disable @typescript-eslint/no-unused-vars */
import { forwardRef, useEffect, useState } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import { useMutation } from "react-query";
import { compareMessageTime } from "../../utils/utils";
import styles from "./Messages.module.scss";
import { messageType, type Message } from "../../types/message.type";
import { useUserStore } from "../../store/userStore";
import { useChannelStore } from "../../store/channelStore";
import { channelApi } from "../../apis/channel.api";
import HeadChat, { type HeadChatProps } from "./HeadChat";
import MessageConfig, { type MessageConfigPayload } from "./MessageConfig";
import MessageItem, { type MessageReaction } from "./MessageItem";
import type { UserType } from "../../types/user.type";
import type { Pagination } from "../../types/query.type";

interface Props {
  messages: Message[];
  pagination: Pagination;
  fetchConversationDataMore: () => void;
  accentDM: string;
  backgroundUrl?: string;
  emptyState?: HeadChatProps;
  children?: React.ReactNode;
  highlightMessageId?: string | null;
}

const MESSAGES_SCROLLABLE_ID = "messagesScrollableDiv";

const BACKGROUND_OVERLAY = "linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.35))";

const Messages = forwardRef<HTMLDivElement, Props>(
  (
    {
      messages,
      pagination,
      fetchConversationDataMore,
      accentDM,
      backgroundUrl,
      emptyState,
      children,
      highlightMessageId = null,
    },
    _,
  ) => {
    const user = useUserStore((state) => state.user);
    const channelId = useChannelStore((state) => state.channelId);
    const hasMessages = messages.length > 0;
    const hasLoadedAllMessages = pagination.totalPages > 0 && pagination.page >= pagination.totalPages;
    const showChannelHead = Boolean(emptyState && (!hasMessages || hasLoadedAllMessages));

    const [reactions, setReactions] = useState<Record<string, MessageReaction[]>>({});
    const [isHoverMessage, setIsHoverMessage] = useState(false);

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

    const handleReact = (messageId: string, emoji: string) => {
      setReactions((prev) => {
        const list = prev[messageId] ?? [];
        const existing = list.find((item) => item.emoji === emoji);

        // Click lại emoji đã thả → toggle (bỏ cảm xúc của chính mình).
        if (existing?.reactedByMe) {
          const next = list
            .map((item) =>
              item.emoji === emoji ? { ...item, count: item.count - 1, reactedByMe: false } : item,
            )
            .filter((item) => item.count > 0);
          return { ...prev, [messageId]: next };
        }

        if (existing) {
          return {
            ...prev,
            [messageId]: list.map((item) =>
              item.emoji === emoji ? { ...item, count: item.count + 1, reactedByMe: true } : item,
            ),
          };
        }

        return {
          ...prev,
          [messageId]: [...list, { emoji, count: 1, reactedByMe: true }],
        };
      });
    };

    const handleReply = (_msg: Message) => {
      // TODO: nối vào composer (setReplyTarget).
    };

    const handleForward = (_msg: Message) => {
      // TODO: mở modal chọn kênh để chuyển tiếp.
    };

    const handleMenuAction = (_msg: Message, _action: string) => {
      // TODO: edit / delete / bookmark.
    };

    const handlePinMessage = (msg: Message) => {
      if (!channelId) return;

      const next = !msg.isPinned;

      pinMutation.mutate({ targetChannelId: channelId, messageId: msg.id, pin: next });
    };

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
          {!hasMessages && showChannelHead ? (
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
                    reactions={reactions[msg.id] ?? []}
                    isPinned={Boolean(msg.isPinned)}
                    isHovered={isHoverMessage && msg.id === highlightMessageId}
                    onReact={handleReact}
                    onReply={handleReply}
                    onForward={handleForward}
                    onPin={handlePinMessage}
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
      </div>
    );
  },
);

Messages.displayName = "Messages";

export default Messages;
