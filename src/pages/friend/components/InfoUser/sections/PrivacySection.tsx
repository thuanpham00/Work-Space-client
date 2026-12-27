import { useState } from "react";
import { Modal, Switch, Select, Input, App } from "antd";
import { BellOff, Ban, Trash2 } from "lucide-react";
import styles from "./PrivacySection.module.scss";
import CollapsibleSection from "../../../../../components/CollapsibleSection/CollapsibleSection";
import MenuItemSetting from "../../../../../components/MenuItemSetting/MenuItem";
import useClearConversation from "../../../../../Hooks/local/useClearConversation";
import useBlockUser from "../../../../../Hooks/local/useBlockUser";
import { useUserStore } from "../../../../../store/userStore";
import type { Channel } from "../../../../../types/channel.type";

const REPORT_REASONS = [
  { value: "spam", label: "Spam hoặc lừa đảo" },
  { value: "harassment", label: "Quấy rối hoặc bắt nạt" },
  { value: "hate", label: "Ngôn ngữ gây thù ghét" },
  { value: "violence", label: "Bạo lực hoặc đe doạ" },
  { value: "inappropriate", label: "Nội dung không phù hợp" },
  { value: "other", label: "Khác" },
];

const PrivacySection = ({ channelDMDetail }: { channelDMDetail: Channel }) => {
  const { notification } = App.useApp();
  const { confirmClearConversation } = useClearConversation();
  const myId = useUserStore((app) => app.user?.id);

  const infoReceiver = channelDMDetail.members?.find((member) => member.userId !== myId);
  const targetName = infoReceiver?.fullName || infoReceiver?.username;

  const { isBlockedByMe, isBlockedMe, confirmBlock, confirmUnblock } = useBlockUser(infoReceiver?.userId);

  const [isMuted, setIsMuted] = useState(false);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>("");
  const [reportDescription, setReportDescription] = useState<string>("");

  const handleToggleMute = (checked: boolean) => {
    setIsMuted(checked);
    notification.success({
      message: checked ? "Đã tắt thông báo đoạn chat" : "Đã bật thông báo đoạn chat",
      placement: "topRight",
      duration: 4,
    });
  };

  const handleSubmitReport = () => {
    if (!reportReason) {
      notification.warning({
        message: "Vui lòng chọn lý do báo cáo",
        placement: "topRight",
        duration: 4,
      });
      return;
    }
    setReportModalOpen(false);
    setReportReason("");
    setReportDescription("");
    notification.success({
      message: "Đã gửi báo cáo. Cảm ơn bạn đã phản hồi",
      placement: "topRight",
      duration: 4,
    });
  };

  return (
    <CollapsibleSection title="Quyền riêng tư và hỗ trợ">
      <MenuItemSetting
        icon={<BellOff size={18} />}
        label="Tắt thông báo đoạn chat"
        right={
          <Switch
            size="small"
            checked={isMuted}
            onChange={handleToggleMute}
            onClick={(_, e) => e.stopPropagation()}
          />
        }
      />

      {/* Mình chặn họ → cho bỏ chặn. Họ chặn mình → ẩn hẳn item (không lộ qua disabled). */}
      {isBlockedByMe && (
        <MenuItemSetting
          icon={<Ban size={18} />}
          label="Bỏ chặn người dùng"
          onClick={() => confirmUnblock(targetName)}
        />
      )}
      {!isBlockedByMe && !isBlockedMe && (
        <MenuItemSetting
          icon={<Ban size={18} />}
          label="Chặn người dùng này"
          danger
          onClick={() => confirmBlock(targetName)}
        />
      )}

      <MenuItemSetting
        icon={<Trash2 size={18} />}
        label="Xoá đoạn chat"
        danger
        onClick={confirmClearConversation}
      />

      <MenuItemSetting
        icon={<BellOff size={18} />}
        label="Báo cáo đoạn chat"
        onClick={() => setReportModalOpen(true)}
      />

      <Modal
        title="Báo cáo đoạn chat"
        open={reportModalOpen}
        onOk={handleSubmitReport}
        onCancel={() => {
          setReportModalOpen(false);
          setReportReason("");
          setReportDescription("");
        }}
        okText="Gửi báo cáo"
        cancelText="Huỷ"
        centered
        width={480}
      >
        <p className={styles.modalDesc}>Giúp chúng tôi hiểu vấn đề. Báo cáo của bạn sẽ được giữ bí mật.</p>

        <div className={styles.formField}>
          <label className={styles.formLabel}>Lý do</label>
          <Select
            value={reportReason || undefined}
            onChange={setReportReason}
            placeholder="Chọn lý do báo cáo"
            options={REPORT_REASONS}
            style={{ width: "100%" }}
          />
        </div>

        <div className={styles.formField}>
          <label className={styles.formLabel}>Mô tả thêm (tuỳ chọn)</label>
          <Input.TextArea
            value={reportDescription}
            onChange={(e) => setReportDescription(e.target.value)}
            placeholder="Cung cấp thêm thông tin chi tiết..."
            rows={4}
            maxLength={500}
            showCount
          />
        </div>
      </Modal>
    </CollapsibleSection>
  );
};

export default PrivacySection;
