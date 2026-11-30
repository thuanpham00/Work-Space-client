import React, { useImperativeHandle, useMemo, useState } from "react";
import { Modal, Button } from "antd";
import { X, Calendar, User, Users, UserPlus, MessageSquare, Check } from "lucide-react";
import AvatarFallback from "../../../../components/AvatarFallback/AvatarFallback";
import { formatDateString } from "../../../../utils/utils";
import styles from "./ChannelProfileModal.module.scss";
import { useMutation, useQuery } from "react-query";
import { WorkspaceMemberStatus } from "../../../../types/workspace.type";
import { channelApi } from "../../../../apis/channel.api";
import type { ChannelProfile } from "../../../../types/channel.type";
import { MASKED_VALUE } from "../../../../constants/config";
import { useNavigate } from "react-router-dom";
import { useChannelStore } from "../../../../store/channelStore";

export interface ChannelProfileModalRef {
  openModal: (idChannelId: string) => void;
}

interface ChannelProfileModalProps {
  backgroundUrlDM?: string;
  accentDM?: string;
  onChannelChange?: () => void;
}

export const ChannelProfileModal = React.forwardRef<ChannelProfileModalRef, ChannelProfileModalProps>(
  ({ backgroundUrlDM, accentDM, onChannelChange }, ref) => {
    const navigate = useNavigate();
    const chooseChannelWorkspace = useChannelStore((state) => state.chooseChannelWorkspace);

    const [visible, setVisible] = useState(false);
    const [channelId, setChannelId] = useState<string>("");

    const { data, isFetching, refetch } = useQuery({
      queryKey: ["infoChannel", channelId],
      queryFn: () => channelApi.infoChannelStatus(channelId),
      enabled: !!channelId && visible,
      staleTime: 1000 * 60 * 5,
      keepPreviousData: true,
    });

    const channelData = data?.data?.data?.channel as ChannelProfile;

    useImperativeHandle(ref, () => ({
      openModal: (idChannelId: string) => {
        setVisible(true);
        setChannelId(idChannelId);
      },
    }));

    const handleClose = () => {
      setVisible(false);
      setChannelId("");
    };

    const bannerStyle = useMemo(() => {
      if (backgroundUrlDM) {
        return { backgroundImage: `url(${backgroundUrlDM})` };
      }
      if (accentDM) {
        return { backgroundColor: accentDM };
      }
      return undefined;
    }, [backgroundUrlDM, accentDM]);

    const status = channelData?.channelStatus as WorkspaceMemberStatus;

    const refreshChannelQueries = () => {
      refetch();
      onChannelChange?.();
    };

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

    const infoItems = useMemo(() => {
      if (!channelData) return [];

      const items: {
        key: string;
        icon: React.ElementType;
        label: string;
        value: React.ReactNode;
      }[] = [
        {
          key: "owner",
          icon: User,
          label: "Chủ sở hữu",
          value: channelData.workspaceOwner?.fullName || channelData.workspaceOwner?.username || MASKED_VALUE,
        },
        {
          key: "joined",
          icon: Calendar,
          label: "Ngày tạo",
          value: formatDateString(channelData.createdAt),
        },
        {
          key: "members",
          icon: Users,
          label: "Thành viên",
          value: `${channelData.quantityMembers || 0} thành viên`,
        },
      ];

      return items;
    }, [channelData]);

    const handleRequestInvite = async () => {
      if (!channelId) return;
      try {
        await requestWorkspaceMutation.mutateAsync(channelId);
        refreshChannelQueries();
      } catch (error) {
        console.error(error);
      }
    };

    const handleCancelRequest = async () => {
      if (!channelId) return;
      try {
        await cancelRequestMutation.mutateAsync(channelId);
        refreshChannelQueries();
      } catch (error) {
        console.error(error);
      }
    };

    const handleAcceptInvite = async () => {
      if (!channelId) return;
      try {
        await acceptInviteMutation.mutateAsync(channelId);
        refetch();
      } catch (error) {
        console.error(error);
      }
    };

    const handleRejectInvite = async () => {
      if (!channelId) return;
      try {
        await rejectInviteMutation.mutateAsync(channelId);
        refetch();
      } catch (error) {
        console.error(error);
      }
    };

    const handleOpenMessage = () => {
      if (!channelId || !channelData) return;
      chooseChannelWorkspace(
        channelData.workspaceId,
        channelData.id,
        channelData.name,
        channelData.workspaceRole,
        channelData.channelRole,
        channelData.isPrivate,
      );
      navigate(`/workspaces/${channelData.workspaceId}`);
    };

    const renderActions = () => {
      switch (status) {
        case WorkspaceMemberStatus.PENDING_INVITE:
          return (
            <div className={styles.friendActionsRow}>
              <Button
                disabled
                icon={<Check size={16} />}
                className={`${styles.friendRequestBtn} ${styles.friendRequestAccepted}`}
                loading={acceptInviteMutation.isLoading}
                onClick={handleAcceptInvite}
              >
                Chấp nhận lời mời
              </Button>
              <Button
                type="primary"
                icon={<MessageSquare size={16} />}
                className={`${styles.friendRequestBtn}`}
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
              loading={cancelRequestMutation.isLoading}
              className={`${styles.friendRequestBtn}`}
              onClick={handleCancelRequest}
            >
              Hủy yêu cầu
            </Button>
          );

        case WorkspaceMemberStatus.ACTIVE:
          return (
            <div className={styles.friendActionsRow}>
              <Button
                disabled
                icon={<Check size={16} />}
                className={`${styles.friendRequestBtn} ${styles.friendRequestAccepted}`}
              >
                Đã tham gia
              </Button>
              <Button
                type="primary"
                icon={<MessageSquare size={16} />}
                className={`${styles.friendRequestBtn}`}
                onClick={handleOpenMessage}
              >
                Nhắn tin
              </Button>
            </div>
          );

        case WorkspaceMemberStatus.CANCELED:
        case WorkspaceMemberStatus.LEFT:
        case null:
          return (
            <Button
              type="primary"
              icon={<UserPlus size={16} />}
              loading={requestWorkspaceMutation.isLoading}
              className={`${styles.friendRequestBtn}`}
              onClick={handleRequestInvite}
            >
              Tham gia
            </Button>
          );
      }
    };

    return (
      <Modal
        open={visible}
        onCancel={handleClose}
        footer={null}
        width={450}
        centered
        className={styles.workspaceProfileModal}
        closeIcon={<X size={18} className={styles.closeIcon} />}
        destroyOnClose
        maskClosable={false}
        loading={isFetching}
      >
        {!isFetching && channelData && (
          <div className={styles.modalBody}>
            <div className={styles.header}>
              <div
                className={`${styles.banner} ${!backgroundUrlDM && !accentDM ? styles.bannerFallback : ""}`}
                style={bannerStyle}
              />
              <div className={styles.avatarWrapper}>
                <AvatarFallback src={null} alt={channelData.name} showStatus={false} size={64} />
              </div>
            </div>

            <div className={styles.content}>
              <div className={styles.meta}>
                <h2 className={styles.workspaceName}>{channelData.name}</h2>
                {channelData.description && <p className={styles.description}>{channelData.description}</p>}
              </div>

              <div className={styles.actions}>{renderActions()}</div>

              <div className={styles.infoSection}>
                {infoItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.key} className={styles.infoRow}>
                      <div className={styles.infoIcon}>
                        <Icon size={16} strokeWidth={1.75} />
                      </div>
                      <div className={styles.infoContent}>
                        <span className={styles.infoLabel}>{item.label}</span>
                        <span className={styles.infoValue}>{item.value}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Modal>
    );
  },
);

ChannelProfileModal.displayName = "ChannelProfileModal";
