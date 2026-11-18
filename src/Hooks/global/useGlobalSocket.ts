import { useChannelMembershipSocketGlobal } from "./useChannelMembershipSocketGlobal";
import { useAuthSocketGlobal } from "./useAuthSocketGlobal";
import { useUnreadSocketGlobal } from "./useUnreadSocketGlobal";
import { useUnreadChannels } from "../local/useUnreadChannel";
import { useReceiveMessageGlobal } from "./useReceiveMessageGlobal";
import { useFriendSocketGlobal } from "./useFriendSocketGlobal";

/**
 * Một đầu mối duy nhất cho mọi socket global (không phụ thuộc channelId).
 * Mount 1 lần ở `MainLayout` — mở file này là thấy app đang nghe gì.
 * - `useAuthSocket`            : heartbeat + token_refresh + auth_error (từ App.tsx)
 * - `useChannelMembershipSocket`: channel_invited / revoked / request_* / resolved (giữ nguyên file Hooks/)
 * - `useUnreadSocket`          : channel_unread + channel_read (từ ListMenu.tsx)
 * - `useUnreadChannels`        : channel_unread (từ ListMenu.tsx)
 * - `useReceiveMessageGlobal`  : receive_message_global (từ SidebarFriend.tsx)
 * - `useFriendSocketGlobal`    : friend_request_* / friend_invite_* / friend_request_resolved (giữ nguyên file Hooks/)
 *
 * Ngoại lệ có lý do, KHÔNG gom vào đây:
 * - `useChannelSocket` (room theo channelId, join/leave + mark_read throttle)
 *   → ở lại `ChannelChat` / `DirectChat`.
 * - `useNotificationSyncSocket` (chạm state local của NotificationBell)
 *   → ở lại `NotificationBell.tsx`, chỉ đổi sang dùng `useSocketEvent`.
 */
export function useGlobalSocket() {
  useAuthSocketGlobal();
  useChannelMembershipSocketGlobal();
  useUnreadSocketGlobal();
  useUnreadChannels();
  useReceiveMessageGlobal();
  useFriendSocketGlobal();
}
