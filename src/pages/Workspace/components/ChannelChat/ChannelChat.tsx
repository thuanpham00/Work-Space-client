/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useRef, useState } from "react";
import { Hash, Lock, PanelRight, UserRoundPlus } from "lucide-react";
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
import type { Message } from "../../../../types/message.type";
import { Button, Tooltip } from "antd";
import ChannelMemberModal, { type ChannelMemberModalRef } from "../ChannelMemberModal/ChannelMemberModal";
import SearchMessageDropdown from "../../../../components/SearchMessageDropdown/SearchMessageDropdown";
import { useSearchMessage } from "../../../../Hooks/local/useSearchMessage";

export default function ChannelChat() {
  const channelId = useChannelStore((app) => app.channelId);
  const accessToken = useUserStore((app) => app.accessToken);
  const userId = useUserStore((app) => app.user?.id);
  const [showInfoPanel, setShowInfoPanel] = useState(true);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [replyTarget, setReplyTarget] = useState<Message | null>(null);

  const modalMemberRef = useRef<ChannelMemberModalRef>(null);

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
      // Ẩn hẳn tin nhắn khỏi khung chat (không hiện placeholder "đã thu hồi").
      // Filter theo id nên idempotent với optimistic của chính người thu hồi.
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
      // Đang soạn reply cho tin vừa thu hồi → huỷ reply.
      setReplyTarget((current) => (current?.id === payload.messageId ? null : current));
    },
    onReactionUpdated: (payload) => {
      // Echo của chính mình đã được optimistic xử lý → bỏ qua.
      if (payload.actorId === String(userId)) return;

      setMessages((prev) =>
        prev.map((msg) => (msg.id === payload.messageId ? { ...msg, reactions: payload.reactions } : msg)),
      );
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

  /** Chuyển kênh khi đang edit → huỷ edit để không sửa nhầm tin của kênh khác. */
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
          <Tooltip title="Thêm thành viên">
            <Button
              type="text"
              className={styles.swMemberBtn}
              onClick={() => modalMemberRef.current?.handleOpen()}
              aria-label="Thêm thành viên"
            >
              <UserRoundPlus size={18} />
            </Button>
          </Tooltip>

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
            accentDM={accentChannel as string}
            backgroundUrl={backgroundUrlChannel as string}
            emptyState={{
              mode: "group",
              name: dataChannelDetail.name,
              subtitle: dataChannelDetail.description,
              isPrivate: dataChannelDetail.isPrivate,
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
            <Composer
              channelId={channelId}
              editingMessage={editingMessage}
              onCancelEdit={() => setEditingMessage(null)}
              onSubmitEdit={handleSubmitEdit}
              replyTo={replyTarget}
              onCancelReply={() => setReplyTarget(null)}
            />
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

      <ChannelMemberModal ref={modalMemberRef} />
    </div>
  );
}
