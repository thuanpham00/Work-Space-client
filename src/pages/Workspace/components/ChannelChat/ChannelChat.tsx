import { useState } from "react";
import { Pin, Search, Hash, Lock, PanelRight } from "lucide-react";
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

  const { messages, setMessages, fetchConversationDataMore, pagination, scrollToBottom } = useScrollMessage();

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
  });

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
          <button className={styles.iconButton} title="Tin nhắn đã ghim">
            <Pin size={20} />
          </button>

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
