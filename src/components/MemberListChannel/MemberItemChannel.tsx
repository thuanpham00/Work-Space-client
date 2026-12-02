import { useCallback, useState } from "react";
import { MessageSquare, MoreHorizontal, ShieldCheck, ShieldMinus, UserMinus, UserX } from "lucide-react";
import { App, Dropdown, type MenuProps } from "antd";
import { useMutation } from "react-query";
import AvatarFallback from "../AvatarFallback/AvatarFallback";
import { ChannelMemberRole, type ChannelMember } from "../../types/channel.type";
import { useChannelStore } from "../../store/channelStore";
import { channelApi } from "../../apis/channel.api";
import styles from "./MemberListChannel.module.scss";
import { useUserStore } from "../../store/userStore";

interface MemberItemChannelProps {
  member: ChannelMember;
  showMenu?: boolean;
}

export default function MemberItemChannel({ member, showMenu = true }: MemberItemChannelProps) {
  const { notification } = App.useApp();

  const [menuOpen, setMenuOpen] = useState(false);
  // Role của người đang xem: chỉ channel OWNER mới được phân quyền / xóa thành viên.
  const viewerRole = useChannelStore((state) => state.channelRole);
  const channelId = useChannelStore((state) => state.channelId);
  const userId = useUserStore((state) => state.user?.id);
  const isChannelOwner = viewerRole === ChannelMemberRole.OWNER;
  const canManageMember = isChannelOwner && member.role !== ChannelMemberRole.OWNER;

  const updateRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: ChannelMemberRole }) =>
      channelApi.updateMemberRole(channelId, userId, role),
    onSuccess: (_data, variables) => {
      notification.success({
        message:
          variables.role === ChannelMemberRole.ADMIN
            ? "Đã gán quyền admin cho thành viên"
            : "Đã gỡ quyền admin khỏi thành viên",
        placement: "topRight",
        duration: 4,
      });
    },
  });

  const getMemberMenuItems = useCallback(
    (target: ChannelMember): MenuProps["items"] => {
      const items: MenuProps["items"] = [
        {
          key: "message",
          label: "Nhắn tin",
          icon: <MessageSquare size={16} />,
          onClick: () => console.log("Nhắn tin", target.userId),
        },
        {
          key: "block",
          label: "Chặn",
          icon: <UserX size={16} />,
          onClick: () => console.log("Chặn", target.userId),
        },
      ];

      if (!canManageMember) return items;

      // Gán quyền admin cho MEMBER, gỡ quyền admin khỏi ADMIN.
      const isTargetAdmin = target.role === ChannelMemberRole.ADMIN;

      return [
        ...items,
        { type: "divider" },
        {
          key: "role",
          label: isTargetAdmin ? "Gỡ quyền admin" : "Gán quyền admin",
          icon: isTargetAdmin ? <ShieldMinus size={16} /> : <ShieldCheck size={16} />,
          disabled: updateRoleMutation.isLoading,
          onClick: () => {
            updateRoleMutation.mutate({
              userId: target.userId,
              role: isTargetAdmin ? ChannelMemberRole.MEMBER : ChannelMemberRole.ADMIN,
            });
            // Đóng menu sau khi chọn để không giữ trạng thái hover lâu
            setMenuOpen(false);
          },
        },
        {
          key: "kick",
          label: "Xóa khỏi kênh",
          icon: <UserMinus size={16} />,
          danger: true,
          onClick: () => console.log("Xóa khỏi kênh", target.userId),
        },
      ];
    },
    [canManageMember, updateRoleMutation],
  );

  const roleDesc =
    member.role === ChannelMemberRole.OWNER
      ? "Người tạo kênh"
      : member.role === ChannelMemberRole.ADMIN
        ? "Quản trị viên"
        : "Thành viên";

  return (
    <div className={`${styles.memberItem} ${menuOpen ? styles.memberItemActive : ""}`}>
      <AvatarFallback src={member.avatar} alt={member.fullName} size={32} showStatus={false} />

      <div className={styles.memberInfo}>
        <span className={styles.memberName}>{member.fullName} {userId === member.userId ? "(Bạn)" : ""}</span>
        <span className={styles.memberDesc}>{roleDesc}</span>
      </div>

      {showMenu && userId !== member.userId && (
        <Dropdown
          menu={{ items: getMemberMenuItems(member) }}
          trigger={["click"]}
          placement="leftTop"
          overlayClassName={styles.dropdownOverlay}
          open={menuOpen}
          onOpenChange={setMenuOpen}
        >
          <button
            type="button"
            className={styles.menuBtn}
            title="Tuỳ chọn"
            aria-label={`Tuỳ chọn thao tác với ${member.fullName}`}
            aria-expanded={menuOpen}
            onClick={(e) => e.stopPropagation()}
          >
            <MoreHorizontal size={18} />
          </button>
        </Dropdown>
      )}
    </div>
  );
}
