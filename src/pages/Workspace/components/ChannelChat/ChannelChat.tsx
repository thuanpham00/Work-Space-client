/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from "react";
import { Search, Hash, Lock, PanelRight } from "lucide-react";
import styles from "./ChannelChat.module.scss";
import Messages from "../../../../components/Messages/Messages";
import Composer from "../../../../components/Composer/Composer";
import { useQuery } from "react-query";
import { useChannelStore } from "../../../../store/channelStore";
import { useUserStore } from "../../../../store/userStore";
import { channelApi } from "../../../../apis/channel.api";
import InfoChannel from "../InfoChannel/InfoChannel";
import type { ChannelMember, ChannelMemberNickname } from "../../../../types/channel.type";
import { useChannelSocket } from "../../../../Hooks/local/useChannelSocket";
import useScrollMessage from "../../../../Hooks/local/useScrollMessage";
import Loading from "../../../../components/Loading/Loading";
import useScrollAttachments from "../../../../Hooks/local/useScrollAttachments";
import type { ChannelPinUpdatedPayload } from "../../../../Hooks/events";
import PinnedMessages from "../../../../components/PinnedMessages/PinnedMessages";

export default function ChannelChat() {
  const channelId = useChannelStore((app) => app.channelId);
  const accessToken = useUserStore((app) => app.accessToken);
  const [showInfoPanel, setShowInfoPanel] = useState(true);

  const { data: dataChannel } = useQuery({
    queryKey: ["channelDetail", channelId, accessToken],
    queryFn: () => channelApi.getChannelDetail(channelId as string),
    enabled: Boolean(channelId),
    staleTime: 5 * 1000, // 5 seconds
    keepPreviousData: true,
  });

  const dataChannelDetail = dataChannel?.data?.data?.channel;
  const accentChannel = dataChannelDetail?.config?.accent;
  const backgroundUrlChannel = dataChannelDetail?.config?.backgroundUrl;
  const nickNamesChannel = dataChannelDetail?.nicknames;
  const membersChannel = (dataChannelDetail?.members || []) as ChannelMember[];

  const {
    messages,
    setMessages,
    fetchConversationDataMore,
    pagination,
    scrollToBottom,
    scrollToMessage,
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
    onPinUpdated: (payload: ChannelPinUpdatedPayload) => {
      const { messageId, action } = payload;
      const next = action === "pinned";

      setMessages((prev) => {
        const target = prev.find((msg) => msg.id === messageId);
        // Trạng thái không đổi → trả về cùng ref `prev` để React bail out, không re-render list.
        if (!target || target.isPinned === next) return prev;

        return prev.map((msg) => (msg.id === messageId ? { ...msg, isPinned: next } : msg));
      });
    },
  });

  const [isSearchingMessage, setIsSearchingMessage] = useState(false);
  const [messageIdSearching, setMessageIdSearching] = useState<string | null>(null);
  /** Id tin nhắn đang được highlight (tự tắt sau 2s trong Messages.tsx). */
  const [highlightMessageId, setHighlightMessageId] = useState<string | null>(null);

  const handleJumpToMessage = (messageId: string) => {
    // kiểm tra messageId có đang trong mảng messages hiện tại ko
    // nếu ko có fetch tiếp api messages trang kế tiếp // cho tới khi tới messageId tồn tại trong mảng messages
    // sau đó scroll tới messageId đó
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

  if (!dataChannelDetail) {
    return <Loading tip="Đang tải..." size="default" />;
  }

  return (
    <div className={styles.chatContainer}>
      <header className={styles.chatHeader}>
        <div className={styles.headerLeft}>
          {dataChannelDetail.isPrivate ? (
            <Lock className={styles.atIcon} size={18} />
          ) : (
            <Hash className={styles.atIcon} size={18} />
          )}
          <span className={styles.headerName}>{dataChannelDetail.name}</span>
        </div>
        <div className={styles.headerRight}>
          <PinnedMessages channelId={channelId} onJumpToMessage={handleJumpToMessage} />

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
            pagination={pagination}
            fetchConversationDataMore={fetchConversationDataMore}
            accentDM={accentChannel as string}
            backgroundUrl={backgroundUrlChannel as string}
            emptyState={{
              mode: "group",
              name: dataChannelDetail.name,
              subtitle: dataChannelDetail.description,
              isPrivate: dataChannelDetail.isPrivate,
            }}
            highlightMessageId={highlightMessageId}
          >
            <Composer channelId={channelId} />
          </Messages>
        </div>

        <div
          className={`transition-all ease-linear overflow-hidden duration-300 ${showInfoPanel ? `opacity-100 w-[25%]` : "opacity-0 pointer-events-none w-0"}`}
        >
          <InfoChannel
            channelDetail={dataChannelDetail}
            accentChannel={accentChannel as string}
            backgroundUrlChannel={backgroundUrlChannel as string}
            nickNames={nickNamesChannel as ChannelMemberNickname[]}
            members={membersChannel}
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
