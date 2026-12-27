import { Button, Tooltip, message } from "antd";
import { Check, UserPlus, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { friendApi } from "../../../../apis/friend.api";
import { userAPI } from "../../../../apis/user.api";
import { StatusRequest } from "../../../../types/user.type";
import styles from "./HeaderFriendAction.module.scss";

export default function HeaderFriendAction({ userId }: { userId?: string }) {
  const queryClient = useQueryClient();

  // Dùng chung cache ["infoUser", userId] với ProfileModal để phân biệt chiều
  // REQUEST_SENT / REQUEST_RECEIVED (getUserRelation không phân biệt chiều).
  const { data } = useQuery({
    queryKey: ["infoUser", userId],
    queryFn: () => userAPI.infoUserStatus(userId!),
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 5,
  });
  const friendStatus = data?.data.data.user.friendStatus;

  const addFriendMutation = useMutation({
    mutationFn: () => friendApi.addFriend(userId!),
    onSuccess: () => {
      // Socket friend_request_sent invalidate ["friends"] / ["countStatusFriends"].
      queryClient.invalidateQueries({ queryKey: ["infoUser", userId] });
    },
    onError: () => message.error("Không thể gửi lời mời kết bạn"),
  });

  const acceptFriendMutation = useMutation({
    mutationFn: () => friendApi.acceptFriend(userId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["infoUser", userId] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["countStatusFriends"] });
    },
    onError: () => message.error("Không thể chấp nhận lời mời"),
  });

  const rejectFriendMutation = useMutation({
    mutationFn: () => friendApi.rejectedFriend(userId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["infoUser", userId] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["countStatusFriends"] });
    },
    onError: () => message.error("Không thể từ chối lời mời"),
  });

  const cancelFriendMutation = useMutation({
    mutationFn: () => friendApi.addFriend(userId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["infoUser", userId] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["countStatusFriends"] });
    },
    onError: () => message.error("Không thể hủy lời mời"),
  });

  switch (friendStatus) {
    case StatusRequest.RECEIVED:
      return (
        <div className={styles.actions}>
          <Button
            size="small"
            type="primary"
            className={styles.actionBtn}
            icon={<Check size={14} />}
            loading={acceptFriendMutation.isLoading}
            onClick={() => acceptFriendMutation.mutate()}
          >
            Chấp nhận
          </Button>
          <Button
            size="small"
            className={styles.actionBtn}
            icon={<X size={14} />}
            loading={rejectFriendMutation.isLoading}
            onClick={() => rejectFriendMutation.mutate()}
          >
            Từ chối
          </Button>
        </div>
      );

    case StatusRequest.REQUESTED:
      return (
        <Tooltip title="Hủy lời mời kết bạn">
          <Button
            size="small"
            className={styles.actionBtn}
            icon={<X size={14} />}
            loading={cancelFriendMutation.isLoading}
            onClick={() => cancelFriendMutation.mutate()}
          >
            Hủy lời mời
          </Button>
        </Tooltip>
      );

    case StatusRequest.ACCEPTED:
      return null;

    default:
      return (
        <Tooltip title="Kết bạn">
          <Button
            size="small"
            className={styles.actionBtn}
            icon={<UserPlus size={14} />}
            loading={addFriendMutation.isLoading}
            onClick={() => addFriendMutation.mutate()}
          >
            Kết bạn
          </Button>
        </Tooltip>
      );
  }
}
