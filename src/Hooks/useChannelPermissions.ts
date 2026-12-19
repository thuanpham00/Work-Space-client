import { useChannelStore } from "../store/channelStore";
import { ChannelMemberRole } from "../types/channel.type";

/**
 * Quyền của người đang xem trong kênh hiện tại - nguồn duy nhất cho mọi UI
 * (`ChannelSettingsModal`, `ChannelMemberModal`, `MemberItemChannel`...) để không
 * nơi nào tự tính quyền lệch nhau.
 *
 * - ADMIN/OWNER: mời + quản lý link ở mọi kênh, duyệt lời mời, sửa thông tin kênh.
 * - MEMBER: chỉ mời trực tiếp và xem link ở kênh công khai, không tạo/thu hồi link,
 *   không duyệt lời mời, không sửa thông tin.
 * - OWNER: thêm quyền xoá kênh và gán/gỡ ADMIN. Không ai kick OWNER.
 */
export const useChannelPermissions = () => {
  const channelRole = useChannelStore((state) => state.channelRole);
  const isPrivate = useChannelStore((state) => state.isPrivate);

  const isOwner = channelRole === ChannelMemberRole.OWNER;
  const isAdmin = channelRole === ChannelMemberRole.ADMIN;
  const isMember = channelRole === ChannelMemberRole.MEMBER;
  const isAdminOrOwner = isOwner || isAdmin;

  /** Mời trực tiếp bạn bè vào kênh. */
  const canInvite = isAdminOrOwner || !isPrivate;
  /** Duyệt / từ chối yêu cầu tham gia và lời mời. */
  const canApprove = isAdminOrOwner;
  /**
   * Xem link ACTIVE: như mời trực tiếp (ADMIN/OWNER mọi kênh, MEMBER kênh public).
   * Kênh riêng tư không hỗ trợ link → xử lý riêng ở content.
   */
  const canViewLink = canInvite;
  /**
   * Tạo / thu hồi link: chỉ ADMIN/OWNER.
   * Link là bearer token, tạo/thu hồi là thao tác quản trị (server chặn bằng
   * `requireChannelAdmin`) - MEMBER chỉ xem.
   */
  const canManageLink = isAdminOrOwner;
  /** Sửa thông tin kênh (tên, mô tả, category, riêng tư). */
  const canManageChannelInfo = isAdminOrOwner;
  /** Rời kênh: OWNER không được rời vì kênh luôn phải có chủ. */
  const canLeaveChannel = isAdmin || isMember;
  /** Xoá kênh: chỉ OWNER. */
  const canDeleteChannel = isOwner;

  /**
   * Gán / gỡ quyền ADMIN cho một thành viên: chỉ OWNER, và không đụng tới OWNER.
   * `targetRole` là role hiện tại của người bị tác động.
   */
  const canManageMemberRole = (targetRole: ChannelMemberRole) =>
    isOwner && targetRole !== ChannelMemberRole.OWNER;

  /**
   * Kick thành viên: OWNER kick được ADMIN/MEMBER, ADMIN chỉ kick được MEMBER.
   * `targetRole` là role hiện tại của người bị tác động (tự kick mình xử lý ở UI).
   */
  const canKickMember = (targetRole: ChannelMemberRole) =>
    targetRole !== ChannelMemberRole.OWNER &&
    (isOwner || (isAdmin && targetRole === ChannelMemberRole.MEMBER));

  return {
    channelRole,
    isPrivate,
    isOwner,
    isAdmin,
    isMember,
    isAdminOrOwner,
    canInvite,
    canApprove,
    canViewLink,
    canManageLink,
    canManageChannelInfo,
    canLeaveChannel,
    canDeleteChannel,
    canManageMemberRole,
    canKickMember,
  };
};
