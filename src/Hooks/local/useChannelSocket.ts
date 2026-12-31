import { useCallback, useEffect, useRef } from "react";
import { useBaseStore } from "../../store/baseStore";
import type { Message } from "../../types/message.type";
import { queryClient } from "../../main";
import { useChannelStore } from "../../store/channelStore";
import { useUserStore } from "../../store/userStore";
import type { Attachment } from "../../types/attachment.type";
import {
  SOCKET_CLIENT_EVENT,
  SOCKET_EMIT_EVENT,
  SOCKET_LISTEN_EVENT,
  type ChannelPinUpdatedPayload,
  type MessageEditedPayload,
  type MessageReactionUpdatedPayload,
  type MessageRecalledPayload,
} from "../events";

interface UseChannelSocketOptions {
  onMessage: (message: Message) => void;
  onAttachmentsUpdated: (attachments: Attachment[]) => void;
  onPinUpdated?: (payload: ChannelPinUpdatedPayload) => void;
  onReactionUpdated?: (payload: MessageReactionUpdatedPayload) => void;
  onMessageRecalled?: (payload: MessageRecalledPayload) => void;
  onMessageEdited?: (payload: MessageEditedPayload) => void;
}

/** Thời gian gom nhiều `mark_read` thành 1 lần gửi (ms). */
const MARK_READ_THROTTLE_MS = 800;

export function useChannelSocket({
  onMessage,
  onAttachmentsUpdated,
  onPinUpdated,
  onReactionUpdated,
  onMessageRecalled,
  onMessageEdited,
}: UseChannelSocketOptions) {
  const socket = useBaseStore((state) => state.socket);
  const channelId = useChannelStore((state) => state.channelId);
  const accessToken = useUserStore((state) => state.accessToken);
  const currentUserId = useUserStore((state) => state.user?.id);

  const onMessageRef = useRef(onMessage);
  const onAttachmentsUpdatedRef = useRef(onAttachmentsUpdated);
  const onPinUpdatedRef = useRef(onPinUpdated);
  const onReactionUpdatedRef = useRef(onReactionUpdated);
  const onMessageRecalledRef = useRef(onMessageRecalled);
  const onMessageEditedRef = useRef(onMessageEdited);

  useEffect(() => {
    onMessageRef.current = onMessage;
    onAttachmentsUpdatedRef.current = onAttachmentsUpdated;
    onPinUpdatedRef.current = onPinUpdated;
    onReactionUpdatedRef.current = onReactionUpdated;
    onMessageRecalledRef.current = onMessageRecalled;
    onMessageEditedRef.current = onMessageEdited;
  }, [onMessage, onAttachmentsUpdated, onPinUpdated, onReactionUpdated, onMessageRecalled, onMessageEdited]);

  /**
   * Throttle `mark_read`.
   *
   * Gửi `mark_read` cho TỪNG tin nhắn sẽ tạo 1 vòng DB write mỗi tin
   * (findUnique + upsert + count) → quá tải khi chat nhóm đông.
   * Gom nhiều tin trong 800ms thành 1 lần gửi (chỉ cần mốc đọc mới nhất).
   */
  const pendingReadRef = useRef<{ channelId: string; messageId: string } | null>(null);
  const readTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flushMarkRead = useCallback(() => {
    if (readTimerRef.current) {
      clearTimeout(readTimerRef.current);
      readTimerRef.current = null;
    }
    const pending = pendingReadRef.current;
    if (!pending) return;

    const currentSocket = useBaseStore.getState().socket;
    // Socket đang reconnect → GIỮ pending, sẽ flush ở `connect` ngay sau khi join.
    if (!currentSocket?.connected) return;

    pendingReadRef.current = null;
    currentSocket.emit(SOCKET_EMIT_EVENT.MARK_READ, {
      channel_id: pending.channelId,
      message_id: pending.messageId,
    });
  }, []);

  useEffect(() => {
    return () => {
      if (readTimerRef.current) {
        clearTimeout(readTimerRef.current);
        readTimerRef.current = null;
      }
    };
  }, []);

  /**
   * Thao tác gọi api để đồng bộ
   * - cập nhật biệt hiệu
   * - cập nhật cài đặt kênh
   *
   * Thao tác cập nhật state ko gọi api để tối ưu hiệu suất
   * - nhận tin nhắn mới
   * - nhận file mới
   */
  useEffect(() => {
    if (!socket || !channelId) return;

    const joinChannel = () => {
      // Mốc đọc của channel cũ còn sót khi disconnect → bỏ đi, không gửi nhầm.
      if (pendingReadRef.current && pendingReadRef.current.channelId !== channelId) {
        pendingReadRef.current = null;
      }
      socket.emit(SOCKET_EMIT_EVENT.JOIN_CHANNEL, channelId);
      // Tin nhận được lúc đang reconnect đã giữ lại trong pendingReadRef →
      // gửi nốt sau khi server chốt xong room (`join_channel` được serialize).
      if (pendingReadRef.current?.channelId === channelId) {
        flushMarkRead();
      }
    };

    const handleMessage = (message: Message) => {
      // Chèn tin vào khung chat chỉ khi đúng channel đang mở (chống lẫn tin
      // từ room cũ trong khoảnh khắc chuyển kênh / cleanup chưa kịp chạy).
      if (String(message?.channelId) !== String(channelId)) return;
      onMessageRef.current(message);
      queryClient.invalidateQueries({ queryKey: ["searchMessages", channelId] });

      // Tin tự gửi → server đã tự chốt read state + reset count → không cần gửi lại.
      if (currentUserId && message?.senderId === String(currentUserId)) return;
      if (!message?.id) return;

      // Báo server "user đã đọc message này".
      // → server chốt lastReadMessageId + reset unread count (nếu đây là tin mới nhất)
      // → đồng bộ badge cho các tab/thiết bị khác của cùng user.
      pendingReadRef.current = { channelId, messageId: message.id };

      if (!readTimerRef.current) {
        readTimerRef.current = setTimeout(() => {
          readTimerRef.current = null;
          flushMarkRead();
        }, MARK_READ_THROTTLE_MS);
      }
    };

    const handleChannelAttachmentsUpdated = (attachments: Attachment[]) => {
      onAttachmentsUpdatedRef.current(attachments);
    };

    const handlePinUpdated = (payload: ChannelPinUpdatedPayload) => {
      onPinUpdatedRef.current?.(payload);

      // Danh sách tin nhắn đã ghim thay đổi → refetch để panel cập nhật.
      queryClient.invalidateQueries({ queryKey: ["pinnedMessages", channelId] });
    };

    const handleReactionUpdated = (payload: MessageReactionUpdatedPayload) => {
      onReactionUpdatedRef.current?.(payload);
    };

    const handleMessageRecalled = (payload: MessageRecalledPayload) => {
      onMessageRecalledRef.current?.(payload);
      queryClient.invalidateQueries({ queryKey: ["searchMessages", channelId] });
    };

    const handleMessageEdited = (payload: MessageEditedPayload) => {
      onMessageEditedRef.current?.(payload);
      queryClient.invalidateQueries({ queryKey: ["searchMessages", channelId] });
    };

    const handleRefreshChannelSettings = () => {
      queryClient.invalidateQueries({ queryKey: ["channelDetail", channelId, accessToken] });
    };

    if (socket.connected) joinChannel();

    // chưa kết nối thì lắng nghe sự kiện "connect" để join channel
    socket.on(SOCKET_CLIENT_EVENT.CONNECT, joinChannel);

    socket.on(SOCKET_LISTEN_EVENT.RECEIVE_MESSAGE, handleMessage);
    socket.on(SOCKET_LISTEN_EVENT.RECEIVE_ATTACHMENTS, handleChannelAttachmentsUpdated);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_PIN_UPDATED, handlePinUpdated);
    socket.on(SOCKET_LISTEN_EVENT.MESSAGE_REACTION_UPDATED, handleReactionUpdated);
    socket.on(SOCKET_LISTEN_EVENT.MESSAGE_RECALLED, handleMessageRecalled);
    socket.on(SOCKET_LISTEN_EVENT.MESSAGE_EDITED, handleMessageEdited);

    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_SETTINGS_UPDATED, handleRefreshChannelSettings);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_NICKNAMES_UPDATED, handleRefreshChannelSettings);

    return () => {
      socket.off(SOCKET_CLIENT_EVENT.CONNECT, joinChannel);

      socket.off(SOCKET_LISTEN_EVENT.RECEIVE_MESSAGE, handleMessage);
      socket.off(SOCKET_LISTEN_EVENT.RECEIVE_ATTACHMENTS, handleChannelAttachmentsUpdated);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_PIN_UPDATED, handlePinUpdated);
      socket.off(SOCKET_LISTEN_EVENT.MESSAGE_REACTION_UPDATED, handleReactionUpdated);
      socket.off(SOCKET_LISTEN_EVENT.MESSAGE_RECALLED, handleMessageRecalled);
      socket.off(SOCKET_LISTEN_EVENT.MESSAGE_EDITED, handleMessageEdited);

      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_SETTINGS_UPDATED, handleRefreshChannelSettings);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_NICKNAMES_UPDATED, handleRefreshChannelSettings);

      // Gửi nốt mốc đọc còn pending trước khi rời channel.
      flushMarkRead();

      if (socket.connected) {
        socket.emit(SOCKET_EMIT_EVENT.LEAVE_CHANNEL, channelId);
      }
    };
  }, [socket, channelId, accessToken, currentUserId, flushMarkRead]);
}
