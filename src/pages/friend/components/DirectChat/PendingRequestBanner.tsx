import { useState } from "react";
import { Button, Popconfirm, Tooltip } from "antd";
import { Ban, Check, Inbox, X } from "lucide-react";
import { channelApi } from "../../../../apis/channel.api";
import { friendApi } from "../../../../apis/friend.api";
import { useChannelStore, modeListFriend } from "../../../../store/channelStore";
import styles from "./PendingRequestBanner.module.scss";

export default function PendingRequestBanner({
  channelId,
  senderId,
  senderName,
}: {
  channelId: string;
  senderId?: string;
  senderName?: string;
}) {
  const chooseChannelFriend = useChannelStore((state) => state.chooseChannelFriend);
  const [submitting, setSubmitting] = useState(false);

  const handleDecline = async () => {
    setSubmitting(true);
    try {
      await channelApi.declineDMRequest(channelId);
      chooseChannelFriend("", "", modeListFriend.list);
    } finally {
      setSubmitting(false);
    }
  };

  const handleBlock = async () => {
    if (!senderId) return;
    setSubmitting(true);
    try {
      await friendApi.blockUser(senderId);
      chooseChannelFriend("", "", modeListFriend.list);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.banner}>
      <div className={styles.bannerInfo}>
        <Inbox size={16} />
        <div>
          <div className={styles.bannerTitle}>Tin nhắn chờ từ {senderName || "người lạ"}</div>
          <div className={styles.bannerSub}>
            Chấp nhận để trò chuyện bình thường (không tự động kết bạn)
          </div>
        </div>
      </div>
      <div className={styles.bannerActions}>
        <Button
          type="primary"
          size="small"
          icon={<Check size={14} />}
          loading={submitting}
          onClick={async () => {
            setSubmitting(true);
            try {
              await channelApi.acceptDMRequest(channelId);
            } finally {
              setSubmitting(false);
            }
          }}
        >
          Chấp nhận
        </Button>
        <Button
          size="small"
          icon={<X size={14} />}
          loading={submitting}
          onClick={handleDecline}
        >
          Từ chối
        </Button>
        <Popconfirm
          title="Chặn người này?"
          description="Họ sẽ không thể nhắn tin lại cho bạn"
          okText="Chặn"
          cancelText="Hủy"
          onConfirm={handleBlock}
        >
          <Tooltip title="Chặn">
            <Button type="text" danger size="small" icon={<Ban size={14} />} loading={submitting} />
          </Tooltip>
        </Popconfirm>
      </div>
    </div>
  );
}
