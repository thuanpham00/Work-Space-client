import { useCallback, useState } from "react";
import { MessageSquare, MoreHorizontal, ShieldCheck, ShieldMinus, UserMinus, UserX } from "lucide-react";
import { App, Dropdown, type MenuProps } from "antd";
import { useMutation, useQueryClient } from "react-query";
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
  const { notification, modal } = App.useApp();
  const queryClient = useQueryClient();

  const [menuOpen, setMenuOpen] = useState(false);
  // Role của người đang xem: OWNER được phân quyền/xóa mọi ADMIN/MEMBER,
  // ADMIN chỉ được xóa MEMBER.
  const viewerRole = useChannelStore((state) => state.channelRole);
  const channelId = useChannelStore((state) => state.channelId);
  const userId = useUserStore((state) => state.user?.id);
  const isChannelOwner = viewerRole === ChannelMemberRole.OWNER;
  const isChannelAdmin = viewerRole === ChannelMemberRole.ADMIN;
  const isSelf = userId === member.userId;
  const canManageMember = isChannelOwner && member.role !== ChannelMemberRole.OWNER;
  const canKick =
    !isSelf &&
    member.role !== ChannelMemberRole.OWNER &&
    (isChannelOwner || (isChannelAdmin && member.role === ChannelMemberRole.MEMBER));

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

  const kickMutation = useMutation({
    mutationFn: () => channelApi.kickMember(channelId, member.userId),
    onSuccess: () => {
      notification.success({
        message: `Đã xóa ${member.fullName} khỏi kênh`,
        placement: "topRight",
        duration: 4,
      });
      queryClient.invalidateQueries({ queryKey: ["channelDetail", channelId] });
    },
  });

  const confirmKick = useCallback(
    (target: ChannelMember) => {
      modal.confirm({
        title: `Xóa ${target.fullName} khỏi kênh?`,
        content:
          target.role === ChannelMemberRole.ADMIN
            ? "Người này đang là quản trị viên. Họ sẽ bị gỡ khỏi kênh ngay."
            : "Thành viên này sẽ không còn truy cập kênh. Tin nhắn cũ vẫn được giữ nguyên.",
        okText: "Xóa",
        okButtonProps: { danger: true },
        cancelText: "Hủy",
        onOk: () => kickMutation.mutateAsync(),
      });
    },
    [kickMutation, modal],
  );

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

      const menuItems: MenuProps["items"] = [...items];

      if (canManageMember) {
        // Gán quyền admin cho MEMBER, gỡ quyền admin khỏi ADMIN.
        const isTargetAdmin = target.role === ChannelMemberRole.ADMIN;

        menuItems.push(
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
        );
      }

      if (canKick) {
        menuItems.push(
          { type: "divider" },
          {
            key: "kick",
            label: "Xóa khỏi kênh",
            icon: <UserMinus size={16} />,
            danger: true,
            disabled: kickMutation.isLoading,
            onClick: () => {
              setMenuOpen(false);
              confirmKick(target);
            },
          },
        );
      }

      return menuItems;
    },
    [canManageMember, canKick, updateRoleMutation, kickMutation.isLoading, confirmKick],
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
