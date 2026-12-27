import React, { useImperativeHandle, useMemo, useState } from "react";
import { Modal, Tabs, Button, Dropdown, message } from "antd";
import {
  MessageSquare,
  UserPlus,
  X,
  UserCheck,
  Calendar,
  Mail,
  Phone,
  User,
  Cake,
  Lock,
  Users,
  Server,
  Check,
  Ban,
  MoreVertical,
  Unlock,
} from "lucide-react";
import AvatarFallback from "../../../../components/AvatarFallback/AvatarFallback";
import { formatDateString } from "../../../../utils/utils";
import styles from "./ProfileModal.module.scss";
import { useMutation, useQuery } from "react-query";
import { userAPI } from "../../../../apis/user.api";
import type { UserType } from "../../../../types/user.type";
import { StatusRequest } from "../../../../types/user.type";
import { friendApi } from "../../../../apis/friend.api";
import useBlockUser from "../../../../Hooks/local/useBlockUser";
import { queryClient } from "../../../../main";
import { modeListFriend, useChannelStore } from "../../../../store/channelStore";
import { channelApi } from "../../../../apis/channel.api";
import { MASKED_VALUE } from "../../../../constants/config";
import { path } from "../../../../utils/path";
import { useNavigate } from "react-router-dom";

export interface ProfileModalRef {
  openModal: (idUserId: string) => void;
  closeModal: () => void;
}

interface ProfileModalProps {
  backgroundUrlDM?: string;
  accentDM?: string;
  onFriendRequestChange?: () => void;
  onMessageClick?: () => void;
}

function getGenderLabel(gender: string) {
  if (gender === "MALE") return "Nam";
  if (gender === "FEMALE") return "Nữ";
  return "Khác";
}

function EmptyState({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: React.ElementType;
  title: string;
  subtitle: string;
}) {
  return (
    <div className={styles.emptyState}>
      <div className={styles.emptyStateIcon}>
        <Icon size={28} strokeWidth={1.5} />
      </div>
      <p className={styles.emptyStateTitle}>{title}</p>
      <p className={styles.emptyStateSubtitle}>{subtitle}</p>
    </div>
  );
}

export const ProfileModal = React.forwardRef<ProfileModalRef, ProfileModalProps>(
  ({ backgroundUrlDM, accentDM, onFriendRequestChange }, ref) => {
    const [visible, setVisible] = useState(false);
    const [userId, setUserId] = useState<string>("");
    const navigate = useNavigate();

    const chooseChannelFriend = useChannelStore((app) => app.chooseChannelFriend);

    const {
      data: dataUser,
      isFetching,
      refetch,
    } = useQuery({
      queryKey: ["infoUser", userId],
      queryFn: () => userAPI.infoUserStatus(userId as string),
      staleTime: 1000 * 60 * 5,
      enabled: !!userId && visible,
    });

    const userData = dataUser?.data.data.user as UserType;
    const channelId = dataUser?.data.data.channel?.id as string;
    const channelName = dataUser?.data.data.channel?.name as string;

    const { isBlockedByMe, isBlockedMe, isMutating, confirmBlock, confirmUnblock } = useBlockUser(userId);

    const { data: mutualData, isLoading: isMutualLoading } = useQuery({
      queryKey: ["mutual", userId],
      queryFn: () => userAPI.getMutual(userId as string),
      enabled: !!userId && visible && !isBlockedMe && !!userData,
      staleTime: 1000 * 60 * 5,
    });

    const mutualFriends = mutualData?.data.data.friends ?? [];
    const mutualWorkspaces = mutualData?.data.data.workspaces ?? [];

    const addFriendMutation = useMutation({
      mutationFn: (friendId: string) => friendApi.addFriend(friendId),
    });

    const acceptFriendMutation = useMutation({
      mutationFn: (friendId: string) => friendApi.acceptFriend(friendId),
    });

    const rejectFriendMutation = useMutation({
      mutationFn: (friendId: string) => friendApi.rejectedFriend(friendId),
    });

    useImperativeHandle(ref, () => ({
      openModal: (idUserId: string) => {
        setVisible(true);
        setUserId(idUserId);
      },
      closeModal: () => {
        setVisible(false);
      },
    }));

    const handleClose = () => {
      setVisible(false);
      setUserId("");
    };

    const handleOpenMutualFriend = (friendId: string) => {
      setUserId(friendId);
    };

    const handleOpenMutualWorkspace = (workspaceId: string) => {
      handleClose();
      navigate(path.workspaces.replace(":id", workspaceId));
    };

    const refreshFriendQueries = () => {
      refetch();
      onFriendRequestChange?.();
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["friendsChannels"] });
      queryClient.invalidateQueries({ queryKey: ["countStatusFriends"] });
      queryClient.invalidateQueries({ queryKey: ["mutual"] });
    };

    const handleAddRequest = async () => {
      if (!userId || !userData) return;

      try {
        await addFriendMutation.mutateAsync(userId);
        refreshFriendQueries();
      } catch (error) {
        console.log(error);
      }
    };

    const handleCancelRequest = async () => {
      if (!userId || !userData) return;

      try {
        await addFriendMutation.mutateAsync(userId);
        refreshFriendQueries();
      } catch (error) {
        console.log(error);
      }
    };

    const handleAcceptRequest = async () => {
      if (!userId || !userData) return;

      try {
        await acceptFriendMutation.mutateAsync(userId);
        refreshFriendQueries();
      } catch (error) {
        console.log(error);
      }
    };

    const handleRejectRequest = async () => {
      if (!userId || !userData) return;

      try {
        await rejectFriendMutation.mutateAsync(userId);
        refreshFriendQueries();
      } catch (error) {
        console.log(error);
      }
    };

    const handleOpenMessage = async () => {
      if (!userId) return;

      let targetChannelId = channelId;
      if (!targetChannelId) {
        try {
          const res = await channelApi.getOrCreateDM(userId);
          targetChannelId = res.data.data.channelId ?? "";
        } catch {
          message.error("Không thể mở cuộc trò chuyện");
          return;
        }
      }

      // Chỉ mở khung chat: nếu chưa có tin → chưa tạo channel, lưu đích để
      // tin đầu tiên (Composer → send_message target_user_id) mới tạo DM.
      chooseChannelFriend(
        targetChannelId,
        userData?.fullName ?? channelName,
        modeListFriend.chat,
        targetChannelId ? "" : userId,
      );
      handleClose();
      navigate(`/friends`);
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

    const infoItems = useMemo(() => {
      if (!userData) return [];

      const items: {
        key: string;
        icon: React.ElementType;
        label: string;
        value: React.ReactNode;
        isPrivate?: boolean;
      }[] = [
        {
          key: "joined",
          icon: Calendar,
          label: "Gia nhập",
          value: formatDateString(userData.createdAt),
        },
        {
          key: "email",
          icon: Mail,
          label: "Email",
          value: userData.email !== "" ? userData.email : MASKED_VALUE,
          isPrivate: userData.email === "",
        },
        {
          key: "phone",
          icon: Phone,
          label: "Số điện thoại",
          value: userData.phone !== "" ? userData.phone : MASKED_VALUE,
          isPrivate: userData.phone === "",
        },
        {
          key: "gender",
          icon: User,
          label: "Giới tính",
          value: userData.gender ? getGenderLabel(userData.gender) : MASKED_VALUE,
          isPrivate: userData.gender === null,
        },
        {
          key: "birthday",
          icon: Cake,
          label: "Ngày sinh",
          value: userData.dateOfBirth ? formatDateString(userData.dateOfBirth as string) : MASKED_VALUE,
          isPrivate: userData.dateOfBirth === "",
        },
      ];

      return items;
    }, [userData]);

    const friendStatus = userData?.friendStatus;

    const renderMutualFriends = () => {
      if (isMutualLoading) {
        return <div className={styles.mutualLoading}>Đang tải...</div>;
      }
      if (!mutualFriends.length) {
        return (
          <EmptyState icon={Users} title="Chưa có bạn chung" subtitle="Bạn bè chung sẽ hiển thị ở đây" />
        );
      }
      return (
        <div className={styles.mutualList}>
          {mutualFriends.map((friend) => (
            <button
              key={friend.id}
              type="button"
              className={styles.mutualItem}
              onClick={() => handleOpenMutualFriend(friend.id)}
            >
              <AvatarFallback
                src={friend.avatar}
                alt={friend.username || friend.fullName || ""}
                size={36}
                showStatus={false}
                className={styles.mutualAvatar}
              />
              <div className={styles.mutualItemText}>
                <span className={styles.mutualItemName}>
                  {friend.displayName || friend.fullName || friend.username}
                </span>
                {friend.username && <span className={styles.mutualItemSub}>@{friend.username}</span>}
              </div>
            </button>
          ))}
        </div>
      );
    };

    const renderMutualWorkspaces = () => {
      if (isMutualLoading) {
        return <div className={styles.mutualLoading}>Đang tải...</div>;
      }
      if (!mutualWorkspaces.length) {
        return (
          <EmptyState
            icon={Server}
            title="Chưa có máy chủ chung"
            subtitle="Các workspace chung sẽ hiển thị ở đây"
          />
        );
      }
      return (
        <div className={styles.mutualList}>
          {mutualWorkspaces.map((workspace) => (
            <button
              key={workspace.id}
              type="button"
              className={styles.mutualItem}
              onClick={() => handleOpenMutualWorkspace(workspace.id)}
            >
              <div className={styles.mutualWorkspaceAvatar}>
                {workspace.avatar ? (
                  <img src={workspace.avatar} alt={workspace.name || ""} />
                ) : (
                  <Server size={18} strokeWidth={1.75} />
                )}
              </div>
              <div className={styles.mutualItemText}>
                <span className={styles.mutualItemName}>{workspace.name || "Workspace"}</span>
              </div>
            </button>
          ))}
        </div>
      );
    };

    const tabItems = [
      {
        key: "mutual-friends",
        label: `Bạn chung${mutualFriends.length ? ` (${mutualFriends.length})` : ""}`,
        children: renderMutualFriends(),
      },
      {
        key: "mutual-servers",
        label: `Máy chủ chung${mutualWorkspaces.length ? ` (${mutualWorkspaces.length})` : ""}`,
        children: renderMutualWorkspaces(),
      },
    ];

    const renderMoreMenu = () => (
      <Dropdown
        menu={{
          items: [
            ...(friendStatus !== StatusRequest.ACCEPTED && !isBlockedMe
              ? [
                  {
                    key: "message",
                    icon: <MessageSquare size={15} />,
                    label: "Nhắn tin",
                    onClick: handleOpenMessage,
                  },
                ]
              : []),
            isBlockedByMe
              ? {
                  key: "unblock",
                  icon: <Unlock size={15} />,
                  label: "Bỏ chặn",
                  onClick: () => confirmUnblock(userData?.fullName),
                }
              : {
                  key: "block",
                  icon: <Ban size={15} />,
                  label: "Chặn",
                  danger: true,
                  onClick: () => confirmBlock(userData?.fullName),
                },
          ],
        }}
        placement="bottomRight"
        trigger={["click"]}
      >
        <Button
          className={styles.moreBtn}
          icon={<MoreVertical size={16} />}
          aria-label="Tùy chọn khác"
          loading={isMutating}
        />
      </Dropdown>
    );

    const renderActions = () => {
      const friendActions = (() => {
        switch (friendStatus) {
          case StatusRequest.ACCEPTED:
            return (
              <Button
                type="primary"
                icon={<MessageSquare size={16} />}
                className={`${styles.friendRequestBtn} ${styles.messageBtn}`}
                onClick={handleOpenMessage}
              >
                Nhắn tin
              </Button>
            );

          case StatusRequest.REQUESTED:
            return (
              <Button
                loading={addFriendMutation.isLoading}
                icon={<X size={16} />}
                className={styles.friendRequestBtn}
                onClick={handleCancelRequest}
              >
                Hủy lời mời
              </Button>
            );

          case StatusRequest.RECEIVED:
            return (
              <>
                <Button
                  type="primary"
                  loading={acceptFriendMutation.isLoading}
                  icon={<Check size={16} />}
                  className={`${styles.friendRequestBtn} ${styles.messageBtn}`}
                  onClick={handleAcceptRequest}
                >
                  Chấp nhận
                </Button>
                <Button
                  loading={rejectFriendMutation.isLoading}
                  icon={<X size={16} />}
                  className={styles.friendRequestBtn}
                  onClick={handleRejectRequest}
                >
                  Từ chối
                </Button>
              </>
            );

          // Người lạ: "Kết bạn" ở hàng chính, "Nhắn tin" nằm trong dropdown "..."
          default:
            return (
              <Button
                block
                type="primary"
                loading={addFriendMutation.isLoading}
                icon={<UserPlus size={16} />}
                className={styles.friendRequestBtn}
                onClick={handleAddRequest}
              >
                Kết bạn
              </Button>
            );
        }
      })();

      return (
        <div className={styles.friendActionsRow}>
          {friendActions}
          {renderMoreMenu()}
        </div>
      );
    };

    return (
      <Modal
        open={visible}
        onCancel={handleClose}
        footer={null}
        width={450}
        centered
        className={styles.fullProfileModal}
        closeIcon={<X size={18} className={styles.closeIcon} />}
        destroyOnClose
        maskClosable={false}
        loading={isFetching}
      >
        {!isFetching && isBlockedMe && (
          <div className={styles.modalBody}>
            <div className={styles.blockedEmptyState}>
              <div className={styles.emptyStateIcon}>
                <Lock size={28} strokeWidth={1.5} />
              </div>
              <p className={styles.emptyStateTitle}>Không thể hiển thị thông tin người dùng này</p>
            </div>
          </div>
        )}

        {!isFetching && !isBlockedMe && userData && (
          <div className={styles.modalBody}>
            <div className={styles.header}>
              <div
                className={`${styles.banner} ${!backgroundUrlDM && !accentDM ? styles.bannerFallback : ""}`}
                style={bannerStyle}
              />
              <div className={styles.avatarWrapper}>
                <AvatarFallback
                  className={styles.avatarOverride}
                  src={userData.avatar}
                  alt={userData.username}
                  size={96}
                  showStatus={false}
                  statusStyle={{
                    bottom: "6px",
                    right: "6px",
                    width: "18px",
                    height: "18px",
                    border: "4px solid var(--color-bg)",
                  }}
                />
              </div>
            </div>

            <div className={styles.content}>
              <div className={styles.meta}>
                <h2 className={styles.fullName}>{userData.fullName}</h2>
                <p className={styles.username}>@{userData.username}</p>
                {friendStatus === StatusRequest.ACCEPTED && (
                  <span className={styles.friendPill}>
                    <UserCheck size={12} />
                    Bạn bè
                  </span>
                )}
              </div>

              {isBlockedByMe ? (
                <div className={styles.blockedRow}>
                  <span className={styles.blockedText}>Bạn đã chặn người này</span>
                  <Button loading={isMutating} onClick={() => confirmUnblock(userData.fullName)}>
                    Bỏ chặn
                  </Button>
                </div>
              ) : (
                <div className={`${styles.actions}`}>{renderActions()}</div>
              )}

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
                        <span className={styles.infoValue}>
                          {item.value}
                          {item.isPrivate && <Lock size={12} className={styles.lockIcon} />}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className={styles.tabsSection}>
                <Tabs defaultActiveKey="mutual-friends" items={tabItems} className={styles.customTabs} />
              </div>
            </div>
          </div>
        )}
      </Modal>
    );
  },
);

ProfileModal.displayName = "ProfileModal";
