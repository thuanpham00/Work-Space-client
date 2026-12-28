import { useQueryClient } from "react-query";
import { SOCKET_LISTEN_EVENT } from "../events";
import { useSocketEvent } from "../useSocketEvent";
import { useUserStore } from "../../store/userStore";

/**
 * Socket global cho tin nhắn chờ (hiển thị trong Tin nhắn trực tiếp):
 * - dm_request_received: tin đầu tới / vừa gửi tạo DM mới → cả 2 phía refresh
 *   `friendsChannels` (A thấy channel ngay, B thấy badge "Chờ" + banner)
 * - dm_request_resolved: accept/decline → refresh friendsChannels
 */
export function useSocketDMRequest() {
  const token = useUserStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["friendsChannels"] });
    queryClient.invalidateQueries({ queryKey: ["search"] });
  };

  useSocketEvent(SOCKET_LISTEN_EVENT.DM_REQUEST_RECEIVED, invalidate, !!token);
  useSocketEvent(SOCKET_LISTEN_EVENT.DM_REQUEST_RESOLVED, () => {
    invalidate();
    queryClient.invalidateQueries({ queryKey: ["friends"] });
    queryClient.invalidateQueries({ queryKey: ["countStatusFriends"] });
    queryClient.invalidateQueries({ queryKey: ["infoUser"] });
    queryClient.invalidateQueries({ queryKey: ["userRelation"] });
  }, !!token);
}
