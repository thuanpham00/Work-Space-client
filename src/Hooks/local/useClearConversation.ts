import { App } from "antd";
import { useMutation } from "react-query";
import { channelApi } from "../../apis/channel.api";
import { useChannelStore } from "../../store/channelStore";
import { useUnreadStore } from "../../store/unreadStore";
import { usePreviewStore } from "../../store/previewStore";
import { useConversationStore } from "../../store/conversationStore";

/**
 * Xóa cuộc trò chuyện phía mình (kiểu WhatsApp) - dùng chung cho header DM và panel thông tin.
 *
 * Không xóa channel: server chỉ ghi mốc `clearedUpToMessageId` trên ChannelMember của user,
 * nên người kia vẫn giữ nguyên lịch sử. Client reset khung chat + badge + preview ngay.
 */
export default function useClearConversation() {
  const channelId = useChannelStore((app) => app.channelId);
  const { modal, notification } = App.useApp();
  const clearChannelUnread = useUnreadStore((app) => app.clearChannelUnread);
  const clearPreview = usePreviewStore((app) => app.clearPreview);
  const markChannelCleared = useConversationStore((app) => app.markChannelCleared);

  const mutation = useMutation(() => channelApi.clearConversation(channelId as string), {
    onSuccess: (res) => {
      const clearedUpToMessageId = res?.data?.data?.clearedUpToMessageId ?? null;
      const targetChannelId = channelId as string;

      // Khung chat đang mở (mọi tab) lắng nghe mốc này để lọc tin cũ.
      markChannelCleared(targetChannelId, clearedUpToMessageId);
      clearChannelUnread(targetChannelId, clearedUpToMessageId);
      clearPreview(targetChannelId);
      
      notification.success({ message: "Đã xóa cuộc trò chuyện", placement: "topRight", duration: 4 });
    },
    onError: () => {
      notification.error({ message: "Xóa cuộc trò chuyện thất bại", placement: "topRight", duration: 4 });
    },
  });

  /** Mở modal xác nhận; chỉ gọi API khi user bấm "Xóa". */
  const confirmClearConversation = () => {
    if (!channelId) return;

    modal.confirm({
      title: "Xóa cuộc trò chuyện?",
      content: "Chỉ bạn không thấy cuộc trò chuyện này nữa. Người kia vẫn giữ tin nhắn.",
      okText: "Xóa",
      cancelText: "Huỷ",
      okButtonProps: { danger: true },
      onOk: () => mutation.mutateAsync(),
    });
  };

  return { confirmClearConversation, isClearing: mutation.isLoading };
}
