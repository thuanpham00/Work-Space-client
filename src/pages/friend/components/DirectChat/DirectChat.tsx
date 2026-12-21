/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from "react";
import { Search, PanelRight } from "lucide-react";
import styles from "./DirectChat.module.scss";
import InfoUser from "../InfoUser/InfoUser";
import { useQuery } from "react-query";
import { channelApi } from "../../../../apis/channel.api";
import type { Channel, ChannelMemberNickname } from "../../../../types/channel.type";
import Messages from "../../../../components/Messages/Messages";
import Composer from "../../../../components/Composer/Composer";
import { useUserStore } from "../../../../store/userStore";
import { useChannelStore } from "../../../../store/channelStore";
import Loading from "../../../../components/Loading/Loading";
import { useChannelSocket } from "../../../../Hooks/local/useChannelSocket";
import useScrollMessage from "../../../../Hooks/local/useScrollMessage";
import useScrollAttachments from "../../../../Hooks/local/useScrollAttachments";
import type { ChannelPinUpdatedPayload } from "../../../../Hooks/events";
import PinnedMessages from "../../../../components/PinnedMessages/PinnedMessages";
import type { Message } from "../../../../types/message.type";
import useBlockUser from "../../../../Hooks/local/useBlockUser";
import BlockedBanner from "../../../../components/BlockedBanner/BlockedBanner";

export default function DirectChat() {
  const accessToken = useUserStore((app) => app.accessToken);
  const channelId = useChannelStore((app) => app.channelId);
  const userId = useUserStore((app) => app.user?.id);
  const [showInfoPanel, setShowInfoPanel] = useState(true);
  /** Tin nhắn đang chỉnh sửa - nguồn dữ liệu duy nhất cho Messages + Composer. */
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  /** Tin nhắn đang được trả lời - nguồn dữ liệu duy nhất cho Messages + Composer. */
  const [replyTarget, setReplyTarget] = useState<Message | null>(null);

  const { data: dataChannelDM } = useQuery({
    queryKey: ["channelDetail", channelId, accessToken],
    queryFn: () => channelApi.getChannelDetail(channelId as string),
    enabled: Boolean(channelId),
    staleTime: 60 * 1000 * 5,
  });

  const channelDMDetail = dataChannelDM?.data?.data?.channel as Channel;
  const backgroundUrlDM = channelDMDetail?.config?.backgroundUrl as string;
  const accentDM = channelDMDetail?.config?.accent as string;
  const nickNames = channelDMDetail?.nicknames as ChannelMemberNickname[];

  const infoReceiver = channelDMDetail?.members?.find((member) => member.userId !== userId);
  const nickName = nickNames?.filter((nickname) => nickname.userId !== userId)[0]?.nickname;
  const displayName = nickName || infoReceiver?.fullName;

  const { isBlockedByMe, isBlockedMe, confirmUnblock } = useBlockUser(infoReceiver?.userId);
  const isBlocked = isBlockedByMe || isBlockedMe;

  const {
    messages,
    setMessages,
    fetchConversationDataMore,
    pagination,
    scrollToBottom,
    scrollToMessage,
    isFetchingMessages,
  } = useScrollMessage();

  const {
    attachments,
    setAttachments,
    pagination: paginationAttachments,
    fetchMore,
    setQuery,
    query,
    isFetchingMore,
  } = useScrollAttachments();

  useChannelSocket({
    onMessage: (message) => {
      setMessages((prev) => [message, ...prev]);
      setTimeout(scrollToBottom, 50);
    },
    onAttachmentsUpdated: (attachments) => {
      setAttachments((prev) => [...attachments, ...prev]);
    },
    onMessageRecalled: (payload) => {
      setMessages((prev) =>
        prev
          .filter((msg) => msg.id !== payload.messageId)
          // Tin reply trỏ tới tin vừa thu hồi → preview đổi sang "Tin nhắn gốc đã bị xóa".
          .map((msg) =>
            msg.replyTo?.id === payload.messageId
              ? { ...msg, replyTo: { ...msg.replyTo, content: null, deletedAt: new Date().toISOString() } }
              : msg,
          ),
      );
      setReplyTarget((current) => (current?.id === payload.messageId ? null : current));
    },
    onReactionUpdated: (payload) => {
      if (payload.actorId === String(userId)) return;

      setMessages((prev) =>
        prev.map((msg) => (msg.id === payload.messageId ? { ...msg, reactions: payload.reactions } : msg)),
      );
    },
    onPinUpdated: (message: ChannelPinUpdatedPayload) => {
      const { messageId, action } = message;
      const next = action === "pinned";

      setMessages((prev) => {
        const target = prev.find((msg) => msg.id === messageId);
        if (!target || target.isPinned === next) return prev;

        return prev.map((msg) => (msg.id === messageId ? { ...msg, isPinned: next } : msg));
      });
    },
    onMessageEdited: (payload) => {
      // Đóng edit mode nếu tin đang sửa vừa được cập nhật (kể cả từ tab khác).
      setEditingMessage((current) => (current?.id === payload.messageId ? null : current));

      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === payload.messageId
            ? { ...msg, content: payload.content, updatedAt: payload.updatedAt }
            : msg,
        ),
      );
    },
  });

  const handleSubmitEdit = (content: string) => {
    if (!editingMessage || !channelId) return;

    const targetId = editingMessage.id;

    // Optimistic: cập nhật ngay trên UI, không chờ API.
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === targetId ? { ...msg, content, updatedAt: new Date().toISOString() } : msg,
      ),
    );
    setEditingMessage(null);

    channelApi.editMessage(channelId, targetId, content);
  };

  /** Chuyển cuộc trò chuyện khi đang edit → huỷ edit để không sửa nhầm tin. */
  useEffect(() => {
    setEditingMessage(null);
    setReplyTarget(null);
  }, [channelId]);

  const [isSearchingMessage, setIsSearchingMessage] = useState(false);
  const [messageIdSearching, setMessageIdSearching] = useState<string | null>(null);
  const [highlightMessageId, setHighlightMessageId] = useState<string | null>(null);

  const handleJumpToMessage = (messageId: string) => {
    setMessageIdSearching(messageId);
    const targetMessage = messages.find((msg) => msg.id === messageId);
    if (targetMessage) {
      scrollToMessage(messageId);
      setHighlightMessageId(messageId);
      setIsSearchingMessage(false);
    } else {
      setIsSearchingMessage(true);
    }
  };

  useEffect(() => {
    if (!isSearchingMessage) return;
    const searchMessage = messages.find((msg) => msg.id === messageIdSearching);
    if (searchMessage) {
      setHighlightMessageId(messageIdSearching);
      setIsSearchingMessage(false);
      // Chờ 1 nhịp render để chắc chắn DOM của message đã được mount.
      setTimeout(() => {
        if (messageIdSearching) scrollToMessage(messageIdSearching);
      }, 50);
      return;
    }
    if (pagination.page >= pagination.totalPages) {
      setIsSearchingMessage(false);
      return;
    }
    fetchConversationDataMore();
  }, [isSearchingMessage, messageIdSearching, pagination.page, pagination.totalPages]);

  if (!channelDMDetail) return <Loading tip="Đang tải..." size="default" />;

  return (
    <div className={styles.chatContainer}>
      <header className={styles.chatHeader}>
        <div className={styles.headerLeft}>
          <span className={styles.headerName}>{displayName}</span>
          <span className={styles.statusIndicator}></span>
        </div>
        <div className={styles.headerRight}>
          <PinnedMessages channelId={channelId as string} onJumpToMessage={handleJumpToMessage} />

          <div className={styles.searchWrapper}>
            <input type="text" placeholder="Tìm kiếm" className={styles.searchInput} />
            <Search className={styles.searchIcon} size={15} />
          </div>

          <button
            className={`${styles.iconButton} ${showInfoPanel ? styles.active : ""}`}
            onClick={() => setShowInfoPanel(!showInfoPanel)}
          >
            <PanelRight size={20} />
          </button>
        </div>
      </header>

      <div className={styles.chatBody}>
        <div className={styles.messagesPane}>
          <Messages
            messages={messages}
            setMessages={setMessages}
            pagination={pagination}
            fetchConversationDataMore={fetchConversationDataMore}
            accentDM={accentDM}
            backgroundUrl={backgroundUrlDM}
            emptyState={{
              mode: "dm",
              name: displayName || "",
              subtitle: infoReceiver?.username || "",
              avatar: infoReceiver?.avatar,
            }}
            highlightMessageId={highlightMessageId}
            isLoading={isFetchingMessages}
            onEdit={(msg) => {
              setEditingMessage(msg);
              setReplyTarget(null);
            }}
            onReply={(msg) => {
              setReplyTarget(msg);
              setEditingMessage(null);
            }}
          >
            {isBlocked ? (
              <BlockedBanner
                isBlockedByMe={isBlockedByMe}
                name={displayName}
                onUnblock={() => confirmUnblock(displayName)}
              />
            ) : (
              <Composer
                channelId={channelId as string}
                editingMessage={editingMessage}
                onCancelEdit={() => setEditingMessage(null)}
                onSubmitEdit={handleSubmitEdit}
                replyTo={replyTarget}
                onCancelReply={() => setReplyTarget(null)}
              />
            )}
          </Messages>
        </div>

        <div className={`${styles.infoUser} ${showInfoPanel ? styles.showInfoUser : styles.hideInfoUser}`}>
          <InfoUser
            channelDMDetail={channelDMDetail}
            backgroundUrlDM={backgroundUrlDM}
            accentDM={accentDM}
            nickNames={nickNames}
            attachments={attachments}
            pagination={paginationAttachments}
            query={query}
            setQuery={setQuery}
            fetchMore={fetchMore}
            isFetchingMore={isFetchingMore}
          />
        </div>
      </div>
    </div>
  );
}
