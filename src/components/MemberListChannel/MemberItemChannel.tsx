import { useCallback, useState } from "react";
import { MessageSquare, MoreHorizontal, ShieldCheck, ShieldMinus, UserMinus, UserRound } from "lucide-react";
import { App, Dropdown, message, type MenuProps } from "antd";
import { useMutation, useQueryClient } from "react-query";
import { useNavigate } from "react-router-dom";
import AvatarFallback from "../AvatarFallback/AvatarFallback";
import { ChannelMemberRole, type ChannelMember } from "../../types/channel.type";
import { modeListFriend, useChannelStore } from "../../store/channelStore";
import { useChannelPermissions } from "../../Hooks/useChannelPermissions";
import { channelApi } from "../../apis/channel.api";
import styles from "./MemberListChannel.module.scss";
import { useUserStore } from "../../store/userStore";
import { path } from "../../utils/path";

interface MemberItemChannelProps {
  member: ChannelMember;
  showMenu?: boolean;
  onViewProfile?: (userId: string) => void;
}

export default function MemberItemChannel({
  member,
  showMenu = true,
  onViewProfile,
}: MemberItemChannelProps) {
  const { notification, modal } = App.useApp();
  const queryClient = useQueryClient();

  const [menuOpen, setMenuOpen] = useState(false);
  const channelId = useChannelStore((state) => state.channelId);
  const chooseChannelFriend = useChannelStore((state) => state.chooseChannelFriend);
  const navigate = useNavigate();
  const userId = useUserStore((state) => state.user?.id);

  // Quyền tính chung với các modal (useChannelPermissions) để không lệch nhau:
  // OWNER gán/gỡ ADMIN + kick ADMIN/MEMBER, ADMIN chỉ kick MEMBER, không ai kick OWNER.
  const { canManageMemberRole, canKickMember } = useChannelPermissions();
  const isSelf = userId === member.userId;
  const canManageMember = canManageMemberRole(member.role);
  const canKick = !isSelf && canKickMember(member.role);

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

  const openDirectMessage = useCallback(
    async (target: ChannelMember) => {
      try {
        const res = await channelApi.getOrCreateDM(target.userId);
        const targetChannelId = res.data.data.channelId ?? "";

        // Giống ProfileModal: chưa có channel thì mở khung chat ảo, tin đầu tiên mới tạo DM.
        chooseChannelFriend(
          targetChannelId,
          target.fullName,
          modeListFriend.chat,
          targetChannelId ? "" : target.userId,
        );
        navigate(path.friends);
      } catch {
        message.error("Không thể mở cuộc trò chuyện");
      }
    },
    [chooseChannelFriend, navigate],
  );

  const getMemberMenuItems = useCallback(
    (target: ChannelMember): MenuProps["items"] => {
      const items: MenuProps["items"] = [
        {
          key: "message",
          label: "Nhắn tin",
          icon: <MessageSquare size={16} />,
          onClick: () => {
            setMenuOpen(false);
            void openDirectMessage(target);
          },
        },
        {
          key: "profile",
          label: "Xem hồ sơ",
          icon: <UserRound size={16} />,
          onClick: () => {
            setMenuOpen(false);
            onViewProfile?.(target.userId);
          },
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
    [canManageMember, canKick, updateRoleMutation, kickMutation.isLoading, confirmKick, onViewProfile, openDirectMessage],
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
        <span className={styles.memberName}>
          {member.fullName} {userId === member.userId ? "(Bạn)" : ""}
        </span>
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
