import { useState } from "react";
import { Switch, App } from "antd";
import { BellOff, Ban, Trash2 } from "lucide-react";
import CollapsibleSection from "../../../../../components/CollapsibleSection/CollapsibleSection";
import MenuItemSetting from "../../../../../components/MenuItemSetting/MenuItem";
import useClearConversation from "../../../../../Hooks/local/useClearConversation";
import useBlockUser from "../../../../../Hooks/local/useBlockUser";
import { useUserStore } from "../../../../../store/userStore";
import type { Channel } from "../../../../../types/channel.type";

const PrivacySection = ({ channelDMDetail }: { channelDMDetail: Channel }) => {
  const { notification } = App.useApp();
  const { confirmClearConversation } = useClearConversation();
  const myId = useUserStore((app) => app.user?.id);

  const infoReceiver = channelDMDetail.members?.find((member) => member.userId !== myId);
  const targetName = infoReceiver?.fullName || infoReceiver?.username;

  const { isBlockedByMe, isBlockedMe, confirmBlock, confirmUnblock } = useBlockUser(infoReceiver?.userId);

  const [isMuted, setIsMuted] = useState(false);

  const handleToggleMute = (checked: boolean) => {
    setIsMuted(checked);
    notification.success({
      message: checked ? "Đã tắt thông báo đoạn chat" : "Đã bật thông báo đoạn chat",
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
    </CollapsibleSection>
  );
};

export default PrivacySection;
