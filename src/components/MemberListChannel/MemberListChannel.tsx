import { useMemo, useRef, type CSSProperties } from "react";
import { ChannelMemberRole, type ChannelMember } from "../../types/channel.type";
import MemberItemChannel from "./MemberItemChannel";
import { ProfileModal, type ProfileModalRef } from "../../pages/friend/components/ProfileModal/ProfileModal";
import styles from "./MemberListChannel.module.scss";

// Thứ tự hiển thị: OWNER -> ADMIN -> MEMBER
const ROLE_ORDER: Record<ChannelMemberRole, number> = {
  [ChannelMemberRole.OWNER]: 0,
  [ChannelMemberRole.ADMIN]: 1,
  [ChannelMemberRole.MEMBER]: 2,
};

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
  const profileModalRef = useRef<ProfileModalRef>(null);

  const sortMembersOrderByRole = useMemo(() => {
    return [...members].sort((a, b) => {
      const orderA = ROLE_ORDER[a.role] ?? ROLE_ORDER[ChannelMemberRole.MEMBER];
      const orderB = ROLE_ORDER[b.role] ?? ROLE_ORDER[ChannelMemberRole.MEMBER];
      if (orderA !== orderB) return orderA - orderB;
      return a.fullName.localeCompare(b.fullName);
    });
  }, [members]);

  return (
    <div
      className={`${styles.memberList} ${fill ? styles.memberListFill : ""} ${className ?? ""}`}
      style={style}
    >
      <div className={styles.memberScrollArea} style={scrollStyle}>
        {sortMembersOrderByRole.map((member) => (
          <MemberItemChannel
            key={member.userId}
            member={member}
            showMenu={showMenu}
            onViewProfile={(userId) => profileModalRef.current?.openModal(userId)}
          />
        ))}
      </div>
      <ProfileModal ref={profileModalRef} />
    </div>
  );
}
