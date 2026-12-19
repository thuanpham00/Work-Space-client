import { useMutation, useQuery } from "react-query";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "antd";
import { Hash, Link2Off, MessageSquare, UserPlus, X } from "lucide-react";
import { channelInviteApi } from "../../apis/channelInvite.api";
import AvatarFallback from "../../components/AvatarFallback/AvatarFallback";
import styles from "./InvitePage.module.scss";
import { channelApi } from "../../apis/channel.api";
import Loading from "../../components/Loading/Loading";
import { WorkspaceMemberStatus } from "../../types/workspace.type";
import { useChannelStore } from "../../store/channelStore";
import { isError404 } from "../../utils/error";
import { path } from "../../utils/path";

export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const chooseChannelWorkspace = useChannelStore((state) => state.chooseChannelWorkspace);
  const navigate = useNavigate();

  const {
    data: dataInvite,
    refetch,
    isFetching,
    isError,
    error,
  } = useQuery({
    queryKey: ["invite", token],
    queryFn: () => channelInviteApi.getInvite(token ?? ""),
    enabled: !!token,
  });

  // 404 = link không tồn tại / đã hết hạn / đã bị thu hồi (server trả cùng message).
  const isInviteNotFound = isError && isError404(error);

  const dataChannel = dataInvite?.data.data.channel;
  const channelName = dataChannel?.name ?? "Kênh";
  const description = dataChannel?.description ?? "";
  const channelType = dataChannel?.type ?? "";

  const requestWorkspaceMutation = useMutation({
    mutationFn: (id: string) => channelApi.requestToJoin(id),
  });

  const cancelRequestMutation = useMutation({
    mutationFn: (id: string) => channelApi.cancelRequestToJoin(id),
  });

  const acceptInviteMutation = useMutation({
    mutationFn: (id: string) => channelApi.acceptInvite(id),
  });

  const rejectInviteMutation = useMutation({
    mutationFn: (id: string) => channelApi.rejectInvite(id),
  });

  const handleRequestInvite = async () => {
    if (!dataChannel) return;
    try {
      await requestWorkspaceMutation.mutateAsync(dataChannel.id);
      refetch();
    } catch (error) {
      console.error(error);
    }
  };

  const handleCancelRequest = async () => {
    if (!dataChannel) return;
    try {
      await cancelRequestMutation.mutateAsync(dataChannel.id);
      refetch();
    } catch (error) {
      console.error(error);
    }
  };

  const handleAcceptInvite = async () => {
    if (!dataChannel) return;
    try {
      await acceptInviteMutation.mutateAsync(dataChannel.id);
      refetch();
    } catch (error) {
      console.error(error);
    }
  };

  const handleRejectInvite = async () => {
    if (!dataChannel) return;
    try {
      await rejectInviteMutation.mutateAsync(dataChannel.id);
      refetch();
    } catch (error) {
      console.error(error);
    }
  };

  // Chỉ hiện Loading toàn trang ở lần tải ĐẦU (chưa có data, chưa có lỗi).
  // Refetch do socket invalidate (`isFetching`) phải giữ nguyên UI cũ → tránh nháy màn hình
  // che mất trạng thái 404.
  if (isFetching && !dataInvite && !isError) return <Loading tip="Đang tải..." size="default" />;

  if (isInviteNotFound) {
    return (
      <div className={styles.invitePage}>
        <div className={styles.inviteCard}>
          <div className={styles.inviteHeader}>
            <div className={styles.inviteErrorIcon}>
              <Link2Off size={32} />
            </div>
            <h1 className={styles.inviteTitle}>Link mời không hợp lệ</h1>
          </div>

          <p className={styles.inviteDescription}>
            Link mời này đã hết hạn, đã bị thu hồi hoặc không chính xác. Hãy liên hệ quản trị viên kênh để
            nhận link mới.
          </p>

          <Button type="primary" className={styles.inviteJoinBtn} onClick={() => navigate(path.friends)}>
            Về trang bạn bè
          </Button>
        </div>
      </div>
    );
  }

  const handleOpenChannel = () => {
    if (!dataChannel) return;
    chooseChannelWorkspace(
      dataChannel.workspaceId,
      dataChannel.id,
      dataChannel.name,
      dataChannel.workspaceRole,
      dataChannel.channelRole,
      dataChannel.isPrivate,
    );
    navigate(`/workspaces/${dataChannel.workspaceId}`);
  };

  const renderAction = () => {
    switch (dataChannel?.channelStatus) {
      case WorkspaceMemberStatus.PENDING_INVITE:
        return (
          <div className={styles.friendActionsRow}>
            <Button
              type="primary"
              className={styles.inviteActionBtn}
              loading={acceptInviteMutation.isLoading}
              onClick={handleAcceptInvite}
            >
              Chấp nhận lời mời
            </Button>
            <Button
              danger
              type="default"
              className={styles.inviteActionBtn}
              loading={rejectInviteMutation.isLoading}
              onClick={handleRejectInvite}
            >
              Từ chối lời mời
            </Button>
          </div>
        );

      case WorkspaceMemberStatus.PENDING_REQUEST:
        return (
          <Button
            type="primary"
            icon={<X size={16} />}
            className={styles.inviteJoinBtn}
            loading={cancelRequestMutation.isLoading}
            onClick={handleCancelRequest}
          >
            Hủy yêu cầu
          </Button>
        );

      case WorkspaceMemberStatus.ACTIVE:
        return (
          <div className={styles.friendActionsRow}>
            <Button
              type="primary"
              icon={<MessageSquare size={16} />}
              className={styles.inviteJoinBtn}
              onClick={handleOpenChannel}
            >
              Vào kênh
            </Button>
          </div>
        );

      case WorkspaceMemberStatus.LEFT:
      case WorkspaceMemberStatus.CANCELED:
      case null:
        return (
          <Button
            type="primary"
            icon={<UserPlus size={16} />}
            className={styles.inviteJoinBtn}
            loading={requestWorkspaceMutation.isLoading}
            onClick={handleRequestInvite}
          >
            Tham gia
          </Button>
        );

      case WorkspaceMemberStatus.BANNED:
        return (
          <Button disabled className={styles.inviteJoinBtn}>
            Bạn đã bị cấm khỏi kênh này
          </Button>
        );

      default:
        return null;
    }
  };

  return (
    <div className={styles.invitePage}>
      <div className={styles.inviteCard}>
        <div className={styles.inviteHeader}>
          <AvatarFallback
            src={null}
            alt={channelName}
            size={72}
            showStatus={false}
            className={styles.inviteAvatar}
          />
          <h1 className={styles.inviteTitle}>{channelName}</h1>
        </div>

        {description ? <p className={styles.inviteDescription}>{description}</p> : null}

        {channelType ? (
          <div className={styles.inviteMeta}>
            <Hash size={12} />
            <span>{channelType}</span>
          </div>
        ) : null}

        <div className={styles.inviteToken}>
          Mã mời: <strong>{token}</strong>
        </div>

        {renderAction()}
      </div>
    </div>
  );
}
