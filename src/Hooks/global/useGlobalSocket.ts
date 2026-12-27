import { useSocketChannel } from "./useSocketChannel";
import { useSocketAuth } from "./useSocketAuth";
import { useSocketUnread } from "./useSocketUnread";
import { useLoadUnreadChannels } from "../local/useLoadUnreadChannels";
import { useSocketMessage } from "./useSocketMessage";
import { useSocketFriend } from "./useSocketFriend";
import { useSocketDMRequest } from "./useSocketDMRequest";

/**
 * Một đầu mối duy nhất cho mọi socket global (không phụ thuộc channelId).
 * Mount 1 lần ở `MainLayout` — mở file này là thấy app đang nghe gì.
 * - `useSocketAuth`        : heartbeat + token_refresh + auth_error
 * - `useSocketChannel`     : channel_invited / revoked / request_* / resolved / channel_updated / role / policy
 * - `useSocketUnread`      : channel_unread + channel_read
 * - `useLoadUnreadChannels`: fetch HTTP unreadChannel (không phải socket)
 * - `useSocketMessage`     : receive_message_global
 * - `useSocketFriend`      : friend_request_* / friend_request_resolved
 * - `useSocketDMRequest`   : dm_request_received / dm_request_resolved
 *
 * Ngoại lệ có lý do, KHÔNG gom vào đây:
 * - `useChannelSocket` (room theo channelId, join/leave + mark_read throttle)
 *   → ở lại `ChannelChat` / `DirectChat`.
 * - `useSocketNotification` (chạm state local của NotificationBell)
 *   → ở lại `NotificationBell.tsx`, chỉ đổi sang dùng `useSocketEvent`.
 */
export function useGlobalSocket() {
  useSocketAuth();
  useSocketChannel();
  useSocketUnread();
  useLoadUnreadChannels();
  useSocketMessage();
  useSocketFriend();
  useSocketDMRequest();
}
