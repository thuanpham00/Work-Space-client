import { useEffect, useState } from "react";
import { App, Button, Input, Modal, Radio, Select, Tooltip } from "antd";
import {
  CheckOutlined,
  ClockCircleOutlined,
  CopyOutlined,
  LinkOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery } from "react-query";
import styles from "../ChannelSettingsModal.module.scss";
import { channelApi } from "../../../../../apis/channel.api";
import { useChannelPermissions } from "../../../../../Hooks/useChannelPermissions";

const TTL_OPTIONS = [
  { label: "1 phút", value: 60 },
  { label: "1 giờ", value: 3600 },
  { label: "24 giờ", value: 86400 },
  { label: "7 ngày", value: 604800 },
  { label: "30 ngày", value: 2592000 },
];

const DEFAULT_TTL = 604800;

/** Chặn rotate link liên tục: 1 lần tạo trong 15 phút khi đang có link. */
const CREATE_COOLDOWN_MS = 15 * 60 * 1000;

const formatRemaining = (ms: number) => {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
};

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

interface InviteLinkSettingsProps {
  channelId: string;
  channelName?: string;
  isPrivate?: boolean;
}

/**
 * Tab "Link mời" của ChannelSettingsModal.
 *
 * - GET link ACTIVE: `channelApi.getLinkInviteChannel` (404 = chưa có link, không phải lỗi).
 * - Tạo link mới: `channelApi.createLinkInviteChannel` (server tự thu hồi link cũ).
 */
export default function InviteLinkSettings({
  channelId,
  channelName = "kênh",
  isPrivate = false,
}: InviteLinkSettingsProps) {
  const { notification } = App.useApp();
  const { canViewLink, canManageLink } = useChannelPermissions();

  const [mode, setMode] = useState<"never" | "expires">("never");
  const [ttl, setTtl] = useState<number>(DEFAULT_TTL);
  const [copied, setCopied] = useState(false);
  const [revokeModalOpen, setRevokeModalOpen] = useState(false);

  const {
    data: linkData,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["linkInviteChannel", channelId],
    queryFn: () => channelApi.getLinkInviteChannel(channelId),
    enabled: Boolean(channelId) && !isPrivate && canViewLink,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });

  const isNotFound = (error as { response?: { status?: number } } | null)?.response?.status === 404;
  const activeLink = !isError ? (linkData?.data.data ?? null) : null;

  const isExpired =
    Boolean(activeLink?.isExpired) ||
    (activeLink?.expiresAt ? new Date(activeLink.expiresAt) < new Date() : false);
  const hasUsableLink = Boolean(activeLink) && !isExpired;

  const [now, setNow] = useState(() => Date.now());
  const linkCreatedAtMs =
    hasUsableLink && activeLink?.createdAt ? new Date(activeLink.createdAt).getTime() : 0;
  const cooldownRemainingMs = linkCreatedAtMs ? Math.max(0, linkCreatedAtMs + CREATE_COOLDOWN_MS - now) : 0;
  const isCreateCooldown = cooldownRemainingMs > 0;

  // Chỉ tick mỗi giây khi đang trong cooldown, tự dừng khi hết.
  useEffect(() => {
    if (!linkCreatedAtMs || linkCreatedAtMs + CREATE_COOLDOWN_MS <= Date.now()) return;

    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (linkCreatedAtMs + CREATE_COOLDOWN_MS <= current) clearInterval(timer);
    }, 1000);

    return () => clearInterval(timer);
  }, [linkCreatedAtMs]);

  const createMutation = useMutation({
    mutationFn: () => channelApi.createLinkInviteChannel(channelId, mode === "never" ? null : ttl),
    onSuccess: () => {
      notification.success({
        message: "Đã tạo link mời mới",
        description: "Link cũ (nếu có) đã bị thu hồi.",
        placement: "topRight",
        duration: 4,
      });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: () => channelApi.revokeLinkInviteChannel(channelId, activeLink!.code),
    onSuccess: () => {
      setRevokeModalOpen(false);
      notification.success({
        message: "Đã thu hồi link mời",
        placement: "topRight",
        duration: 4,
      });
      // Cache ["linkInviteChannel"] được đồng bộ qua socket `channel_link_updated`
      // (useSocketChannel) → server trả 404 ở lần GET kế tiếp, UI về trạng thái chưa có link.
    },
  });

  const handleCopy = async () => {
    if (!activeLink) return;
    try {
      await navigator.clipboard.writeText(activeLink.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error("Copy failed", err);
    }
  };

  const renderActiveLink = () => {
    if (isLoading) {
      return <div className={styles.linkEmpty}>Đang tải link mời...</div>;
    }

    if (isError && !isNotFound) {
      return <div className={styles.linkEmpty}>Không thể tải link mời.</div>;
    }

    if (!activeLink) {
      return (
        <div className={styles.linkEmpty}>
          <LinkOutlined />
          <span>Kênh chưa có link mời nào.</span>
        </div>
      );
    }

    if (isExpired) {
      return (
        <div className={styles.linkEmpty}>
          Link đã hết hạn.{canManageLink ? " Tạo link mới để tiếp tục mời." : ""}
        </div>
      );
    }

    return (
      <>
        <div className={styles.linkBox}>
          <Input value={activeLink.url} readOnly />
          <Tooltip title={copied ? "Đã sao chép" : "Sao chép"}>
            <Button
              type={copied ? "default" : "primary"}
              icon={copied ? <CheckOutlined /> : <CopyOutlined />}
              onClick={handleCopy}
              aria-label="Sao chép link mời"
            />
          </Tooltip>
        </div>

        <div className={styles.linkHintRow}>
          <span className={styles.linkHint}>
            <ClockCircleOutlined />
            {activeLink.expiresAt === null
              ? "Không hết hạn"
              : `Hết hạn lúc ${formatDateTime(activeLink.expiresAt)}`}
          </span>
          {canManageLink && (
            <Button
              type="text"
              size="small"
              danger
              className={styles.revokeLink}
              onClick={() => setRevokeModalOpen(true)}
            >
              Thu hồi
            </Button>
          )}
        </div>

        <span className={`${styles.linkHint} ${styles.linkMeta}`}>
          <UserOutlined />
          {activeLink.createdBy
            ? `Tạo bởi ${activeLink.createdBy.fullName || activeLink.createdBy.username || "quản trị viên"} - ${formatDateTime(activeLink.createdAt)}`
            : `Tạo lúc ${formatDateTime(activeLink.createdAt)}`}
        </span>
      </>
    );
  };

  // Không có quyền xem link (kênh private hoặc không phải member): chỉ báo lý do.
  if (!canViewLink) {
    return (
      <div className={styles.linkSection}>
        <div>
          <h3 className={styles.sectionTitle}>Link mời của {channelName}</h3>
          <p className={styles.sectionDesc}>
            Bạn không có quyền xem link mời của kênh này. Liên hệ quản trị viên nếu cần mời ai đó vào kênh.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.linkSection}>
      <div>
        <h3 className={styles.sectionTitle}>Link mời của {channelName}</h3>
        <p className={styles.sectionDesc}>
          {isPrivate
            ? "Kênh riêng tư không hỗ trợ link mời. Chỉ thành viên được quản trị viên mời trực tiếp mới có thể tham gia."
            : "Ai có link đều có thể tham gia kênh, trừ khi kênh đã chuyển sang riêng tư."}
        </p>
      </div>

      {!isPrivate && (
        <>
          {/* Link hiện tại */}
          <div className={styles.linkCard}>
            <div className={styles.linkLabel}>
              <LinkOutlined />
              <span>Link hiện tại</span>
            </div>
            {renderActiveLink()}
          </div>

          {/* Tạo link mới - chỉ ADMIN/OWNER */}
          {canManageLink && (
            <div className={styles.createBlock}>
              <h4 className={styles.linkLabel}>Tạo link mới</h4>
              <p className={styles.sectionDesc}>Tạo link mới sẽ tự động vô hiệu hóa link đang hoạt động.</p>

              <Radio.Group
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className={styles.modeGroup}
              >
                <Radio value="never">Không hết hạn</Radio>
                <Radio value="expires">Có hạn sử dụng</Radio>
              </Radio.Group>

              {mode === "expires" && (
                <div className={styles.ttlRow}>
                  <span className={styles.ttlLabel}>Thời hạn</span>
                  <Select value={ttl} onChange={setTtl} options={TTL_OPTIONS} style={{ width: 160 }} />
                </div>
              )}

              <div className={styles.createActions}>
                <Button
                  type="primary"
                  loading={createMutation.isLoading}
                  disabled={isCreateCooldown}
                  onClick={() => createMutation.mutate()}
                >
                  {hasUsableLink ? "Tạo link mới" : "Tạo link"}
                </Button>
                {isCreateCooldown && (
                  <span className={styles.linkHint}>
                    Chờ {formatRemaining(cooldownRemainingMs)} để tạo link mới (tránh vô hiệu link đang chia
                    sẻ).
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Xác nhận thu hồi link: Modal thay vì Popconfirm để dễ đọc cảnh báo. */}
          <Modal
            open={revokeModalOpen}
            title="Thu hồi link mời?"
            okText="Thu hồi"
            cancelText="Hủy"
            okButtonProps={{ danger: true, loading: revokeMutation.isLoading }}
            onOk={() => revokeMutation.mutate()}
            onCancel={() => setRevokeModalOpen(false)}
            destroyOnClose
          >
            <p className={styles.confirmDesc}>
              Mọi người đang giữ link này sẽ không thể tham gia kênh nữa. Bạn vẫn có thể tạo link mới bất cứ
              lúc nào.
            </p>
          </Modal>
        </>
      )}
    </div>
  );
}
