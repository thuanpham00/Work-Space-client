/* eslint-disable @typescript-eslint/no-unused-vars */
import { App } from "antd";
import { useQueryClient } from "react-query";
import { useUserStore } from "../../store/userStore";
import type { FriendBlockPayload, FriendRequestPayload } from "../../types/friend.type";
import { SOCKET_LISTEN_EVENT } from "../events";
import { useSocketEvent } from "../useSocketEvent";

/**
 * Socket global cho luồng kết bạn.
 *
 * Pattern: client thao tác (HTTP) → server bắn socket ngược lại → client nghe
 * event → invalidate cache để refresh API.
 *
 * 4 event, phân theo HÀNH ĐỘNG:
 * - `friend_request_sent`     → A (người gửi): đồng bộ các tab/thiết bị của A.
 * - `friend_request_received`  → B (người nhận): toast + refresh chuông.
 * - `friend_request_resolved`  → bên còn lại của lời mời (A hoặc B) sau khi
 *   lời mời được `accepted` / `rejected` / `cancelled`.
 * - `friend_request_withdrawn` → bên nhận lời mời (B) khi lời mời bị rút /
 *   bị từ chối — dùng để gỡ khỏi list "yêu cầu đã nhận".
 *
 * Payload dùng chung `FriendRequestPayload`: `friendId` / `friendName` /
 * `friendAvatar` LUÔN là **đối tác** (người còn lại), `action` cho biết
 * hành động vừa xảy ra.
 *
 * Nguyên tắc toast: chỉ báo những gì user KHÔNG thể tự biết từ UI.
 * - `received` → B không hành động gì, phải được báo.
 * - `accepted`  → trạng thái "bạn bè" thay đổi, đáng thông báo.
 * - `rejected` / `cancelled` → user tự thấy được qua list đã refresh
 *   (mục tương ứng biến mất khỏi list), nên chỉ invalidate là đủ.
 */
export function useSocketFriend() {
  const accessToken = useUserStore((state) => state.accessToken);
  const { notification } = App.useApp();
  const queryClient = useQueryClient();

  // Refresh danh sách bạn (đã gửi / đã nhận / đã kết bạn) + số đếm + trạng thái
  // quan hệ của từng cặp (HeaderFriendAction / ProfileModal / SidebarFriend / SearchPage).
  const invalidateFriends = () => {
    queryClient.invalidateQueries({ queryKey: ["friends"] });
    queryClient.invalidateQueries({ queryKey: ["countStatusFriends"] });
    queryClient.invalidateQueries({ queryKey: ["infoUser"] });
    queryClient.invalidateQueries({ queryKey: ["userRelation"] });
    queryClient.invalidateQueries({ queryKey: ["search"] });
  };

  // Refresh danh sách channel DM của bạn bè (chỉ có khi đã ACCEPTED)
  const invalidateFriendsChannels = () => {
    queryClient.invalidateQueries({ queryKey: ["friendsChannels"] });
    // Sidebar DM đọc preview từ ["messageChannel"] → kết bạn / hủy kết bạn
    // làm thay đổi danh sách đoạn chat hiển thị.
    queryClient.invalidateQueries({ queryKey: ["messageChannel"] });
  };

  // Refresh chuông thông báo
  const invalidateNotification = () => {
    queryClient.invalidateQueries({ queryKey: ["notificationList", accessToken] });
  };

  // Quan hệ bạn bè đổi → bạn chung / đích chuyển tiếp / profile modal đều đổi.
  const invalidateFriendRelation = () => {
    queryClient.invalidateQueries({ queryKey: ["mutual"] });
    queryClient.invalidateQueries({ queryKey: ["forwardTargets"] });
    queryClient.invalidateQueries({ queryKey: ["infoUser"] });
  };

  // 1. A gửi lời mời kết bạn (đồng bộ các tab/thiết bị khác của A)
  useSocketEvent(
    SOCKET_LISTEN_EVENT.FRIEND_REQUEST_SENT,
    (_data: FriendRequestPayload) => {
      invalidateFriends();
    },
    !!accessToken,
  );

  // 2. B nhận lời mời kết bạn từ A → toast + refresh danh sách + chuông
  useSocketEvent(
    SOCKET_LISTEN_EVENT.FRIEND_REQUEST_RECEIVED,
    (data: FriendRequestPayload) => {
      notification.info({
        message: "Lời mời kết bạn mới",
        description: `${data.friendName} đã gửi lời mời kết bạn cho bạn`,
        placement: "topRight",
        duration: 4,
      });

      invalidateFriends();
      invalidateNotification();
    },
    !!accessToken,
  );

  // 3. Lời mời đã được xử lý (accepted / rejected / cancelled)
  useSocketEvent(
    SOCKET_LISTEN_EVENT.FRIEND_REQUEST_RESOLVED,
    (data: FriendRequestPayload) => {
      // Chỉ "accepted" mới cần toast — rejected/cancelled user tự thấy
      // được qua list đã refresh nên không báo.
      if (data.action === "accepted") {
        notification.success({
          message: "Kết bạn thành công",
          description: `Bạn và ${data.friendName} đã trở thành bạn bè`,
          placement: "topRight",
          duration: 4,
        });

        invalidateFriendsChannels();
      }

      invalidateFriends();
      invalidateNotification();
      invalidateFriendRelation();
    },
    !!accessToken,
  );

  // 4. Lời mời bị rút / bị từ chối → gỡ khỏi list "yêu cầu đã nhận" (phía B)
  // Không toast: B tự thấy mục đó biến mất khỏi list sau khi refresh.
  useSocketEvent(
    SOCKET_LISTEN_EVENT.FRIEND_REQUEST_WITHDRAWN,
    (_data: FriendRequestPayload) => {
      invalidateFriendsChannels();
      invalidateFriends();
      invalidateNotification();
      invalidateFriendRelation();
    },
    !!accessToken,
  );

  /**
   * 5. Chặn / bỏ chặn → đồng bộ mọi nơi hiển thị trạng thái block.
   *
   * Server gửi cho cả 2 phía, nhưng KHÔNG toast cho phía bị chặn (không lộ).
   * Người bấm chặn đã có toast từ mutation (useBlockUser) → ở đây chỉ toast
   * khi chính mình bị chặn? Không: không bao giờ nói "bạn bị chặn". Chỉ invalidate.
   *
   * - `relation`       → panel thông tin + banner composer đọc lại.
   * - `channelDetail`  → đoạn chat đang mở cập nhật.
   * - `friendsChannels`/`friends` → sidebar, invite list.
   */
  const invalidateAfterBlockChange = () => {
    queryClient.invalidateQueries({ queryKey: ["relation"] });
    queryClient.invalidateQueries({ queryKey: ["mutual"] });
    queryClient.invalidateQueries({ queryKey: ["forwardTargets"] });
    queryClient.invalidateQueries({ queryKey: ["channelDetail"] });
    queryClient.invalidateQueries({ queryKey: ["infoChannel"] });
    queryClient.invalidateQueries({ queryKey: ["blockedUsers"] });
    queryClient.invalidateQueries({ queryKey: ["friendInviteChannel"] });
    invalidateFriendsChannels();
    invalidateFriends();
    invalidateFriendRelation();
  };

  useSocketEvent(
    SOCKET_LISTEN_EVENT.FRIEND_BLOCKED,
    (_data: FriendBlockPayload) => invalidateAfterBlockChange(),
    !!accessToken,
  );

  useSocketEvent(
    SOCKET_LISTEN_EVENT.FRIEND_UNBLOCKED,
    (_data: FriendBlockPayload) => invalidateAfterBlockChange(),
    !!accessToken,
  );
}
