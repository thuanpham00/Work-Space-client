import type { CSSProperties } from "react";
import type { ChannelMember } from "../../types/channel.type";
import MemberItemChannel from "./MemberItemChannel";
import styles from "./MemberListChannel.module.scss";

interface MemberListChannelProps {
  members: ChannelMember[];
  /** Chiều cao tối đa của vùng cuộn. Mặc định không giới hạn. */
  maxHeight?: string | number;
  /** Section chiếm toàn bộ chiều cao còn lại của container cha (flex) */
  fill?: boolean;
  /** Hiển thị nút tuỳ chọn trên mỗi thành viên */
  showMenu?: boolean;
  style?: CSSProperties;
  className?: string;
}

export default function MemberListChannel({
  members,
  maxHeight,
  fill = false,
  showMenu = true,
  style,
  className,
}: MemberListChannelProps) {
  const scrollStyle: CSSProperties | undefined = maxHeight === undefined ? undefined : { maxHeight };

  return (
    <div
      className={`${styles.memberList} ${fill ? styles.memberListFill : ""} ${className ?? ""}`}
      style={style}
    >
      <div className={styles.memberScrollArea} style={scrollStyle}>
        {members.map((member) => (
          <MemberItemChannel key={member.userId} member={member} showMenu={showMenu} />
        ))}
      </div>
    </div>
  );
}
