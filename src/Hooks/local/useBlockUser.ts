import { App } from "antd";
import { useMutation, useQuery } from "react-query";
import { friendApi } from "../../apis/friend.api";
import { userAPI } from "../../apis/user.api";
import { useUserStore } from "../../store/userStore";
import { UserRelation } from "../../types/user.type";

/**
 * Chặn / bỏ chặn một user, dùng chung cho panel thông tin và banner đoạn chat.
 *
 * - `relation` đọc từ server (`GET /users/:id/relation`) → F5 vẫn đúng trạng thái,
 *   không giữ block trong `useState` local.
 * - Mọi nơi hiển thị cùng key `["relation", userId]` → socket invalidate là đồng bộ.
 * - Confirm modal trước khi chặn: đây là thao tác ảnh hưởng cả 2 phía.
 */
export default function useBlockUser(targetUserId: string | undefined) {
  const { modal, notification } = App.useApp();
  const accessToken = useUserStore((app) => app.accessToken);

  const relationQuery = useQuery({
    queryKey: ["relation", targetUserId, accessToken],
    queryFn: () => userAPI.getUserRelation(targetUserId as string),
    enabled: Boolean(targetUserId),
    staleTime: 60 * 1000 * 5,
  });

  const relation = relationQuery.data?.data?.data?.relation ?? UserRelation.STRANGER;
  const isBlockedByMe = relation === UserRelation.BLOCKED_BY_ME;
  const isBlockedMe = relation === UserRelation.BLOCKED_ME;

  /**
   * Không invalidate ở mutation: server emit `friend_blocked` / `friend_unblocked`
   * cho cả 2 phía, `useSocketFriend` nghe event đó và refresh cache (cùng pattern
   * với add/accept friend). Mutation chỉ báo kết quả cho người thao tác.
   */
  const blockMutation = useMutation(() => friendApi.blockUser(targetUserId as string), {
    onSuccess: () => {
      notification.success({ message: "Đã chặn người dùng", placement: "topRight", duration: 4 });
    },
  });

  const unblockMutation = useMutation(() => friendApi.unblockUser(targetUserId as string), {
    onSuccess: () => {
      notification.success({ message: "Đã bỏ chặn người dùng", placement: "topRight", duration: 4 });
    },
  });

  /** Mở confirm; chỉ gọi API khi user xác nhận. */
  const confirmBlock = (name?: string | null) => {
    if (!targetUserId) return;

    modal.confirm({
      title: `Chặn ${name || "người dùng này"}?`,
      content: "Hai bạn sẽ không nhắn tin cho nhau được. Lịch sử chat không bị xoá.",
      okText: "Chặn",
      cancelText: "Huỷ",
      okButtonProps: { danger: true },
      onOk: () => blockMutation.mutateAsync(),
    });
  };

  const confirmUnblock = (name?: string | null) => {
    if (!targetUserId) return;

    modal.confirm({
      title: `Bỏ chặn ${name || "người dùng này"}?`,
      content: "Hai bạn có thể nhắn tin lại và lịch sử chat vẫn còn nguyên.",
      okText: "Bỏ chặn",
      cancelText: "Huỷ",
      onOk: () => unblockMutation.mutateAsync(),
    });
  };

  return {
    relation,
    isBlockedByMe,
    isBlockedMe,
    isLoading: relationQuery.isLoading,
    isMutating: blockMutation.isLoading || unblockMutation.isLoading,
    confirmBlock,
    confirmUnblock,
  };
}
