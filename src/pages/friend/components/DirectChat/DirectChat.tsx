/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from "react";
import { PanelRight } from "lucide-react";
import styles from "./DirectChat.module.scss";
import InfoUser from "../InfoUser/InfoUser";
import { useQuery, useQueryClient } from "react-query";
import { channelApi } from "../../../../apis/channel.api";
import { friendApi } from "../../../../apis/friend.api";
import type { Channel, ChannelMemberNickname } from "../../../../types/channel.type";
import type { FriendDMChannelResponse } from "../../../../types/friend.type";
import Messages from "../../../../components/Messages/Messages";
import Composer from "../../../../components/Composer/Composer";
import { useUserStore } from "../../../../store/userStore";
import { useChannelStore, modeListFriend } from "../../../../store/channelStore";
import Loading from "../../../../components/Loading/Loading";
import { useChannelSocket } from "../../../../Hooks/local/useChannelSocket";
import useScrollMessage from "../../../../Hooks/local/useScrollMessage";
import useScrollAttachments from "../../../../Hooks/local/useScrollAttachments";
import type { ChannelPinUpdatedPayload } from "../../../../Hooks/events";
import PinnedMessages from "../../../../components/PinnedMessages/PinnedMessages";
import type { Message } from "../../../../types/message.type";
import useBlockUser from "../../../../Hooks/local/useBlockUser";
import BlockedBanner from "../../../../components/BlockedBanner/BlockedBanner";
import { StatusRequest } from "../../../../types/user.type";
import PendingRequestBanner from "./PendingRequestBanner";
import HeaderFriendAction from "./HeaderFriendAction";
import SearchMessageDropdown from "../../../../components/SearchMessageDropdown/SearchMessageDropdown";
import { useSearchMessage } from "../../../../Hooks/local/useSearchMessage";

export default function DirectChat() {
  const accessToken = useUserStore((app) => app.accessToken);
  const queryClient = useQueryClient();
  const channelId = useChannelStore((app) => app.channelId);
  const draftTargetUserId = useChannelStore((app) => app.draftTargetUserId);
  const chooseChannelFriend = useChannelStore((app) => app.chooseChannelFriend);
  const channelName = useChannelStore((app) => app.channelName);
  const handleChannelCreated = (newChannelId: string) => {
    chooseChannelFriend(newChannelId, channelName, modeListFriend.chat);
    queryClient.invalidateQueries({ queryKey: ["friendsChannels"] });
    queryClient.invalidateQueries({ queryKey: ["channelDetail", newChannelId, accessToken] });
  };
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

  // Khung chat ảo (chưa có channel / chưa gửi tin đầu) dùng tên + id đích từ store.
  const isDraftDM = !channelId && Boolean(draftTargetUserId);
  const displayName = isDraftDM ? channelName : (nickName || infoReceiver?.fullName);
  const receiverUserId = isDraftDM ? draftTargetUserId : infoReceiver?.userId;

  const { isBlockedByMe, isBlockedMe, confirmUnblock } = useBlockUser(receiverUserId);
  const isBlocked = isBlockedByMe || isBlockedMe;

  // DM đang PENDING phía mình → hiện banner Chấp nhận / Từ chối / Chặn ngay trong khung chat
  const { data: dataChannelsFriends } = useQuery({
    queryKey: ["friendsChannels", StatusRequest.ACCEPTED, accessToken, ""],
    queryFn: () => friendApi.getChannelsFriends({ search: "" }),
    enabled: Boolean(accessToken),
    staleTime: 1000 * 60 * 15,
  });
  const pendingChannel = (dataChannelsFriends?.data.data.channels ?? []).find(
    (ch: FriendDMChannelResponse) => ch.channelId === channelId && ch.dmRequestStatus === "PENDING",
  );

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

  const searchMessage = useSearchMessage(channelId);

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

  if (!channelId && !isDraftDM) return <Loading tip="Đang tải..." size="default" />;
  if (channelId && !channelDMDetail) return <Loading tip="Đang tải..." size="default" />;

  return (
    <div className={styles.chatContainer}>
      <header className={styles.chatHeader}>
        <div className={styles.headerLeft}>
          <span className={styles.headerName}>{displayName}</span>
          <span className={styles.statusIndicator}></span>
          <HeaderFriendAction userId={receiverUserId} />
        </div>
        <div className={styles.headerRight}>
          <PinnedMessages channelId={channelId} onJumpToMessage={handleJumpToMessage} />

          <SearchMessageDropdown
            keyword={searchMessage.keyword}
            onKeywordChange={searchMessage.setKeyword}
            debouncedKeyword={searchMessage.debouncedKeyword}
            results={searchMessage.results}
            isFetching={searchMessage.isFetching}
            onSelect={handleJumpToMessage}
          />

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
              subtitle: infoReceiver?.username || channelName || "",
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
            ) : pendingChannel ? (
              <PendingRequestBanner
                channelId={channelId}
                senderId={receiverUserId}
                senderName={displayName}
              />
            ) : (
              <Composer
                channelId={channelId}
                targetUserId={draftTargetUserId}
                onChannelCreated={handleChannelCreated}
                editingMessage={editingMessage}
                onCancelEdit={() => setEditingMessage(null)}
                onSubmitEdit={handleSubmitEdit}
                replyTo={replyTarget}
                onCancelReply={() => setReplyTarget(null)}
              />
            )}
          </Messages>
        </div>

        <div className={`${styles.infoUser} ${showInfoPanel && channelDMDetail ? styles.showInfoUser : styles.hideInfoUser}`}>
          {channelDMDetail && (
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
          )}
        </div>
      </div>
    </div>
  );
}
