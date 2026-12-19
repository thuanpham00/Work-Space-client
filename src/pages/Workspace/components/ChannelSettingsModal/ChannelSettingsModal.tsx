import { forwardRef, useImperativeHandle, useState } from "react";
import { App, Button, Input, Menu, type MenuProps, Modal } from "antd";
import {
  InfoCircleOutlined,
  SettingOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import styles from "./ChannelSettingsModal.module.scss";
import ChannelInfoForm from "./section/ChannelInfoForm";
import InviteLinkSettings from "./section/InviteLinkSettings";
import MemberListChannel from "../../../../components/MemberListChannel/MemberListChannel";
import { useMutation, useQuery } from "react-query";
import { channelApi } from "../../../../apis/channel.api";
import type { Channel } from "../../../../types/channel.type";
import { useUserStore } from "../../../../store/userStore";
import { useChannelPermissions } from "../../../../Hooks/useChannelPermissions";

export type ChannelSettingsModalRef = {
  handleOpen: (initialKey?: string) => void;
  handleClose: () => void;
};

interface ChannelSettingsModalProps {
  channelId: string;
  channelName?: string;
  onClose?: () => void;
}

type MenuItem = Required<MenuProps>["items"][number];

/**
 * Menu dựng theo quyền người xem (không phải mảng tĩnh):
 * - "Quyền riêng tư" / "Thông báo": chưa implement → chưa hiện.
 * - "Mời thành viên" / "Link mời": ẩn khi không có quyền (vd kênh riêng tư + MEMBER).
 *   Kênh riêng tư + ADMIN/OWNER vẫn thấy "Link mời" (content hiển thị notice).
 */
const buildMenuItems = ({
  canInvite,
  canViewLink,
}: {
  canInvite: boolean;
  canViewLink: boolean;
}): MenuItem[] => [
  {
    key: "general",
    label: "Tổng quan",
    icon: <InfoCircleOutlined />,
    children: [{ key: "info", label: "Thông tin kênh" }],
  },
  {
    key: "members",
    label: "Thành viên",
    icon: <TeamOutlined />,
    children: [
      { key: "member-list", label: "Danh sách thành viên" },
      ...(canInvite ? [{ key: "invite", label: "Mời thành viên" }] : []),
      // MEMBER vẫn xem được link (kênh public) - chỉ tạo/thu hồi mới bị chặn.
      ...(canViewLink ? [{ key: "invite-link", label: "Link mời" }] : []),
    ],
  },
  {
    key: "advanced",
    label: "Nâng cao",
    icon: <SettingOutlined />,
  },
];

/** Tab mặc định an toàn khi key được yêu cầu bị ẩn với người xem hiện tại. */
const DEFAULT_KEY = "info";

/** Key nào thuộc submenu cấp 1 nào (để auto mở đúng submenu khi deep-link). */
const PARENT_OF_KEY: Record<string, string | null> = {
  info: "general",
  "member-list": "members",
  invite: "members",
  "invite-link": "members",
  advanced: null,
};

const ChannelSettingsModal = forwardRef<ChannelSettingsModalRef, ChannelSettingsModalProps>(
  ({ channelId, channelName = "kênh", onClose }, ref) => {
    const { notification } = App.useApp();
    const accessToken = useUserStore((app) => app.accessToken);
    const {
      isAdmin,
      isPrivate,
      canInvite,
      canViewLink,
      canLeaveChannel,
      canDeleteChannel,
    } = useChannelPermissions();
    const menuItems = buildMenuItems({ canInvite, canViewLink });
    const [open, setOpen] = useState(false);
    const [activeKey, setActiveKey] = useState<string>(DEFAULT_KEY);
    const [openKeys, setOpenKeys] = useState<string[]>(["general"]);

    // Query chi tiết kênh
    const { data: channelDetail, isLoading } = useQuery({
      queryKey: ["channelDetail", channelId, accessToken],
      queryFn: () => channelApi.getChannelDetail(channelId),
      enabled: Boolean(channelId),
      staleTime: 1000 * 60 * 5,
      keepPreviousData: true,
    });

    const channel: Channel | undefined = channelDetail?.data.data.channel;

    const leaveMutation = useMutation({
      mutationFn: () => channelApi.leaveChannel(channelId),
      onSuccess: () => {
        notification.success({
          message: `Đã rời khỏi kênh ${channelName}`,
          placement: "topRight",
          duration: 4,
        });
        setLeaveModalOpen(false);
        setConfirmName("");
        setOpen(false);
        onClose?.();
      },
    });

    const [confirmName, setConfirmName] = useState("");
    const [leaveModalOpen, setLeaveModalOpen] = useState(false);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);

    const closeMutation = useMutation({
      mutationFn: () => channelApi.closeChannel(channelId),
      onSuccess: () => {
        notification.success({
          message: `Đã đóng kênh ${channelName}`,
          placement: "topRight",
          duration: 4,
        });
        // Store + cache đã được đồng bộ qua socket `channel_deleted` (useSocketChannel).
        setDeleteModalOpen(false);
        setConfirmName("");
        setOpen(false);
        onClose?.();
      },
    });

    const confirmLeave = () => {
      setLeaveModalOpen(true);
    };

    useImperativeHandle(ref, () => ({
      handleOpen: (initialKey?: string) => {
        setOpen(true);
        if (!initialKey) return;

        // Deep-link có thể trỏ tới key bị ẩn với người xem hiện tại (vd "invite-link"
        // với MEMBER ở kênh riêng tư) → fallback về tab mặc định để không mở tab chết.
        const allowedKeys = new Set<string>();
        menuItems.forEach((item) => {
          if (!item) return;
          if ("children" in item && item.children) {
            item.children.forEach((child) => child && allowedKeys.add(String(child.key)));
          } else if ("key" in item && item.key != null) {
            allowedKeys.add(String(item.key));
          }
        });

        const targetKey = allowedKeys.has(initialKey) ? initialKey : DEFAULT_KEY;
        setActiveKey(targetKey);

        // Mở submenu cấp 1 chứa tab được chọn để item hiện rõ trong menu.
        const parentKey = PARENT_OF_KEY[targetKey];
        if (parentKey) {
          setOpenKeys((prev) => (prev.includes(parentKey) ? prev : [...prev, parentKey]));
        }
      },
      handleClose: () => setOpen(false),
    }));

    const handleClick: MenuProps["onClick"] = ({ key }) => {
      setActiveKey(key);
    };

    const handleCancel = () => {
      setOpen(false);
      onClose?.();
    };

    const renderContent = () => {
      if (activeKey === "info") {
        return <ChannelInfoForm channel={channel!} isLoading={isLoading} onCancel={handleCancel} />;
      }

      if (activeKey === "member-list") {
        return (
          <div className={styles.memberPanel}>
            <h3 className={styles.memberPanelTitle}>Danh sách thành viên</h3>
            <MemberListChannel members={channel?.members ?? []} fill />
          </div>
        );
      }

      if (activeKey === "invite-link") {
        return <InviteLinkSettings channelId={channelId} channelName={channelName} isPrivate={isPrivate} />;
      }

      if (activeKey === "advanced") {
        // Menu 1 cấp: OWNER chỉ xóa kênh, ADMIN/MEMBER chỉ rời kênh.
        if (canDeleteChannel) {
          return (
            <div className={styles.actionRow}>
              <div className={styles.actionInfo}>
                <h3 className={styles.actionTitle}>Xóa kênh</h3>
                <p className={styles.actionDesc}>
                  Kênh sẽ bị đóng và ẩn khỏi workspace. Toàn bộ thành viên mất quyền truy cập
                  {" "}{channelName}. Hành động này không thể hoàn tác từ giao diện.
                </p>
              </div>
              <Button danger type="primary" onClick={() => setDeleteModalOpen(true)}>
                Xóa kênh
              </Button>
            </div>
          );
        }

        return (
          <div className={styles.actionRow}>
            <div className={styles.actionInfo}>
              <h3 className={styles.actionTitle}>Rời khỏi kênh</h3>
              <p className={styles.actionDesc}>
                Bạn sẽ mất quyền truy cập {channelName}
                {isAdmin ? " và quyền quản trị viên" : ""}. Tin nhắn
                cũ vẫn được giữ nguyên và bạn có thể được mời lại sau.
              </p>
            </div>
            <Button
              danger
              type="primary"
              loading={leaveMutation.isLoading}
              disabled={!canLeaveChannel}
              onClick={confirmLeave}
            >
              Rời khỏi kênh
            </Button>
          </div>
        );
      }

      return (
        <div className={styles.placeholder}>
          <div className={styles.placeholderIcon}>
            <SettingOutlined />
          </div>
          <h3 className={styles.placeholderTitle}>Cài đặt {channelName}</h3>
          <p className={styles.placeholderDesc}>
            Nội dung cho mục <strong>{activeKey}</strong> sẽ được implement sau
          </p>
          <div className={styles.placeholderBadge}>{activeKey}</div>
        </div>
      );
    };

    return (
      <Modal
        open={open}
        onCancel={handleCancel}
        footer={null}
        width="90vw"
        height="90vh"
        centered
        destroyOnClose
        rootClassName={styles.modalRoot}
        title={"Cài đặt kênh"}
      >
        <div className={styles.wrapper}>
          <Menu
            mode="inline"
            items={menuItems}
            selectedKeys={[activeKey]}
            openKeys={openKeys}
            onOpenChange={setOpenKeys}
            onClick={handleClick}
            defaultOpenKeys={["general"]}
            className={styles.menu}
          />

          <div className={styles.content}>{renderContent()}</div>
        </div>

        <Modal
          open={deleteModalOpen}
          title={`Xóa kênh ${channelName}?`}
          okText="Xóa kênh"
          cancelText="Hủy"
          okButtonProps={{
            danger: true,
            disabled: confirmName.trim() !== channelName,
            loading: closeMutation.isLoading,
          }}
          onOk={() => closeMutation.mutateAsync()}
          onCancel={() => {
            setDeleteModalOpen(false);
            setConfirmName("");
          }}
          destroyOnClose
        >
          <p className={styles.confirmDesc}>
            Kênh sẽ bị đóng với toàn bộ thành viên. Nhập <strong>{channelName}</strong> để xác nhận.
          </p>
          <Input
            value={confirmName}
            onChange={(e) => setConfirmName(e.target.value)}
            placeholder={channelName}
            onPressEnter={() => {
              if (confirmName.trim() === channelName && !closeMutation.isLoading) {
                closeMutation.mutateAsync();
              }
            }}
          />
        </Modal>

        <Modal
          open={leaveModalOpen}
          title={`Rời khỏi kênh ${channelName}?`}
          okText="Rời kênh"
          cancelText="Hủy"
          okButtonProps={{
            danger: true,
            disabled: confirmName.trim() !== channelName,
            loading: leaveMutation.isLoading,
          }}
          onOk={() => leaveMutation.mutateAsync()}
          onCancel={() => {
            setLeaveModalOpen(false);
            setConfirmName("");
          }}
          destroyOnClose
        >
          <p className={styles.confirmDesc}>
            {isAdmin
              ? "Bạn sẽ rời kênh và mất quyền quản trị viên."
              : "Bạn sẽ không còn truy cập kênh này."}{" "}
            Nhập <strong>{channelName}</strong> để xác nhận.
          </p>
          <Input
            value={confirmName}
            onChange={(e) => setConfirmName(e.target.value)}
            placeholder={channelName}
            onPressEnter={() => {
              if (confirmName.trim() === channelName && !leaveMutation.isLoading) {
                leaveMutation.mutateAsync();
              }
            }}
          />
        </Modal>
      </Modal>
    );
  },
);

ChannelSettingsModal.displayName = "ChannelSettingsModal";

export default ChannelSettingsModal;
