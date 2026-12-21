import { Ban } from "lucide-react";
import styles from "./BlockedBanner.module.scss";

interface BlockedBannerProps {
  /** Mình là người đã chặn đối phương (BLOCKED_BY_ME). */
  isBlockedByMe: boolean;
  name?: string | null;
  onUnblock: () => void;
}

/**
 * Thay chỗ Composer khi DM đang bị chặn - KHÔNG xoá đoạn chat, lịch sử vẫn đọc được.
 *
 * - Người chặn: nói rõ + nút "Bỏ chặn".
 * - Người bị chặn: trung tính, không lộ "ai chặn ai", không có nút bỏ chặn.
 */
export default function BlockedBanner({ isBlockedByMe, name, onUnblock }: BlockedBannerProps) {
  return (
    <div className={styles.banner}>
      <Ban size={16} className={styles.icon} />
      <span className={styles.text}>
        {isBlockedByMe
          ? `Bạn đã chặn ${name || "người dùng này"}. Gỡ chặn để nhắn tin tiếp.`
          : "Không thể gửi tin nhắn cho người dùng này."}
      </span>
      {isBlockedByMe && (
        <button type="button" className={styles.unblockBtn} onClick={onUnblock}>
          Bỏ chặn
        </button>
      )}
    </div>
  );
}
