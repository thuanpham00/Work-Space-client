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

export default function DirectChat() {
  const accessToken = useUserStore((app) => app.accessToken);
  const channelId = useChannelStore((app) => app.channelId);
  const userId = useUserStore((app) => app.user?.id);
  const [showInfoPanel, setShowInfoPanel] = useState(true);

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

  const { messages, setMessages, fetchConversationDataMore, pagination, scrollToBottom, scrollToMessage } =
    useScrollMessage();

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
    onPinUpdated: (message: ChannelPinUpdatedPayload) => {
      const { messageId, action } = message;
      const next = action === "pinned";

      setMessages((prev) => {
        const target = prev.find((msg) => msg.id === messageId);
        if (!target || target.isPinned === next) return prev;

        return prev.map((msg) => (msg.id === messageId ? { ...msg, isPinned: next } : msg));
      });
    },
  });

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
          >
            <Composer channelId={channelId as string} />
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
