/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Attachment } from "../types/attachment.type";
import type {
  Channel,
  ChannelBody,
  ChannelConfig,
  ChannelMemberRole,
  ChannelNicknamesBody,
  ChannelProfile,
  ChannelRequestItem,
  ChannelSettingsBody,
  ChannelUnread,
  InfoStatusChannelResponse,
  InviteUserToChannelBody,
  UpdateChannelMemberRoleResponse,
  ForwardTargets,
} from "../types/channel.type";
import type { Media } from "../types/media.type";
import type { Message, MessageReaction, PinnedMessage } from "../types/message.type";
import type { QueryBase } from "../types/query.type";
import type { SuccessResponse } from "../types/utils.type";
import type {
  DMRequestItem,
  DMRequestReceivedPayload,
} from "../types/dmRequest.type";
import Http from "../utils/http";

export const channelApi = {
  /** Danh sách đích chuyển tiếp tin nhắn (bạn bè + channel đã join). */
  getForwardTargets: () => {
    return Http.get<SuccessResponse<ForwardTargets>>("/channels/forward-targets");
  },

  /** Lấy DM channel đã có tin với 1 user; trả null nếu chưa từng nhắn (channel chỉ tạo khi gửi tin đầu). */
  getOrCreateDM: (userId: string) => {
    return Http.post<SuccessResponse<{ channelId: string | null }>>("/channels/dm", { userId });
  },

  /** Tin nhắn chờ: danh sách, badge, chi tiết, chấp nhận / từ chối. */
  getDMRequests: (params?: { page?: number; limit?: number; search?: string }) => {
    return Http.get<
      SuccessResponse<{
        requests: DMRequestItem[];
        total: number;
        page: number;
        limit: number;
      }>
    >("/channels/requests", { params });
  },

  getDMRequestCount: () => {
    return Http.get<SuccessResponse<{ count: number }>>("/channels/requests/count");
  },

  getDMRequestDetail: (channelId: string) => {
    return Http.get<SuccessResponse<DMRequestReceivedPayload & { sender: DMRequestItem["sender"] }>>(
      `/channels/${channelId}/request`,
    );
  },

  acceptDMRequest: (channelId: string) => {
    return Http.post<SuccessResponse<{ channelId: string; status: "ACCEPTED" | "DECLINED" }>>(
      `/channels/${channelId}/request/accept`,
    );
  },

  declineDMRequest: (channelId: string) => {
    return Http.post<SuccessResponse<{ channelId: string; status: "ACCEPTED" | "DECLINED" }>>(
      `/channels/${channelId}/request/decline`,
    );
  },

  getChannelDetail: (channelId: string) => {
    return Http.get<SuccessResponse<{ channel: Channel }>>(`/channels/${channelId}`);
  },

  getMessagesChannel: (channelId: string, params: QueryBase) => {
    return Http.get<
      SuccessResponse<{ messages: Message[]; total_page: number; page: number; limit: number }>
    >(`/channels/${channelId}/messages`, {
      params,
    });
  },

  searchMessages: (channelId: string, search: string) => {
    return Http.get<SuccessResponse<{ messages: Message[]; total: number }>>(
      `/channels/${channelId}/messages/search`,
      { params: { search } },
    );
  },

  getAttachmentsChannel: (channelId: string, params: QueryBase) => {
    return Http.get<
      SuccessResponse<{ attachments: Attachment[]; total_page: number; page: number; limit: number }>
    >(`/channels/${channelId}/attachments`, {
      params,
    });
  },

  getFriendsInviteChannel: (channelId: string, params: QueryBase) => {
    return Http.get<
      SuccessResponse<{ friends: any[]; totalPages: number; page: number; limit: number; total: number }>
    >(`/channels/${channelId}/invite-friends`, {
      params,
    });
  },

  getRequestListChannel: (channelId: string) => {
    return Http.get<
      SuccessResponse<{ requests: ChannelRequestItem[]; inviteCount: number; joinCount: number }>
    >(`/channels/${channelId}/requests`);
  },

  create: (data: ChannelBody) => {
    return Http.post<SuccessResponse<{ channel: Channel }>>("/channels", data);
  },

  upload: (channelId: string, file: FormData) => {
    return Http.post<SuccessResponse<Media>>(`/channels/${channelId}/upload`, file, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },

  updateInfo: (channelId: string, data: Partial<ChannelBody>) => {
    return Http.patch<SuccessResponse<{ channel: Channel }>>(`/channels/${channelId}`, data);
  },

  updateSettings: (channelId: string, data: ChannelSettingsBody) => {
    return Http.patch<SuccessResponse<{ channel: ChannelConfig }>>(`/channels/${channelId}/settings`, data);
  },

  updateNicknames: (channelId: string, data: ChannelNicknamesBody) => {
    return Http.patch<SuccessResponse<{ nicknames: Record<string, string> }>>(
      `/channels/${channelId}/nicknames`,
      data,
    );
  },

  unreadChannel: () => {
    return Http.get<SuccessResponse<{ unreadFriends: ChannelUnread[] }>>(`/channels/unread`);
  },

  infoChannelStatus: (channelId: string) => {
    return Http.get<SuccessResponse<{ channel: ChannelProfile }>>(`/channels/${channelId}/status`);
  },

  requestToJoin: (channelId: string) => {
    return Http.post<SuccessResponse<InfoStatusChannelResponse>>(`/channels/${channelId}/request-join`);
  },

  cancelRequestToJoin: (channelId: string) => {
    return Http.delete<SuccessResponse<InfoStatusChannelResponse>>(`/channels/${channelId}/request-join`);
  },

  acceptInvite: (channelId: string) => {
    return Http.post<SuccessResponse<InfoStatusChannelResponse>>(`/channels/${channelId}/accept-invite`);
  },

  rejectInvite: (channelId: string) => {
    return Http.post<SuccessResponse<InfoStatusChannelResponse>>(`/channels/${channelId}/reject-invite`);
  },

  inviteUserToChannel: (channelId: string, data: InviteUserToChannelBody) => {
    return Http.post<SuccessResponse<InfoStatusChannelResponse>>(`/channels/${channelId}/invite`, data);
  },

  revokeInvite: (channelId: string, userId: string) => {
    return Http.delete<SuccessResponse<InfoStatusChannelResponse>>(
      `/channels/${channelId}/invites/${userId}`,
    );
  },

  approveJoinRequest: (channelId: string, userId: string) => {
    return Http.post<SuccessResponse<InfoStatusChannelResponse>>(
      `/channels/${channelId}/requests/${userId}/approve`,
    );
  },

  rejectJoinRequest: (channelId: string, userId: string) => {
    return Http.post<SuccessResponse<InfoStatusChannelResponse>>(
      `/channels/${channelId}/requests/${userId}/reject`,
    );
  },

  updateMemberRole: (channelId: string, userId: string, role: ChannelMemberRole) => {
    return Http.patch<SuccessResponse<UpdateChannelMemberRoleResponse>>(
      `/channels/${channelId}/members/${userId}/role`,
      { role },
    );
  },

  /** Kick thành viên khỏi channel (OWNER: ADMIN/MEMBER, ADMIN: MEMBER). */
  kickMember: (channelId: string, userId: string) => {
    return Http.delete<
      SuccessResponse<{
        channelId: string;
        channelName: string | null;
        workspaceId: string | null;
        userId: string;
        kickedById: string;
      }>
    >(`/channels/${channelId}/members/${userId}`);
  },

  /** Tự rời khỏi channel (ADMIN/MEMBER; OWNER phải xóa kênh). */
  leaveChannel: (channelId: string) => {
    return Http.delete<
      SuccessResponse<{
        channelId: string;
        channelName: string | null;
        workspaceId: string | null;
        userId: string;
      }>
    >(`/channels/${channelId}/members/me`);
  },

  /** Đóng kênh (soft delete) - chỉ channel OWNER. */
  closeChannel: (channelId: string) => {
    return Http.delete<
      SuccessResponse<{
        channelId: string;
        channelName: string | null;
        workspaceId: string | null;
        deletedById: string;
      }>
    >(`/channels/${channelId}`);
  },

  getLinkInviteChannel: (channelId: string) => {
    return Http.get<
      SuccessResponse<{
        code: string;
        url: string;
        expiresAt: string | null;
        isExpired: boolean;
        createdBy: { id: string; fullName: string | null; username: string | null } | null;
        createdAt: string;
      }>
    >(`/channels/${channelId}/link`, { silentOnError: true });
  },

  /** Tạo link mời mới. ttlSeconds: null = không hết hạn, số = hết hạn sau n giây. Link cũ bị thu hồi tự động. */
  createLinkInviteChannel: (channelId: string, ttlSeconds: number | null) => {
    return Http.post<
      SuccessResponse<{ code: string; url: string; expiresAt: string | null; createdAt: string }>
    >(`/channels/${channelId}/link`, { ttlSeconds });
  },

  /** Thu hồi link mời theo code. */
  revokeLinkInviteChannel: (channelId: string, code: string) => {
    return Http.patch<SuccessResponse<{ code: string; status: string; revokedAt: string | null }>>(
      `/channels/${channelId}/link/${code}/revoke`,
    );
  },

  getPinnedMessages: (channelId: string) => {
    return Http.get<SuccessResponse<{ messages: PinnedMessage[] }>>(`/channels/${channelId}/pins`);
  },

  /** Ghim 1 tin nhắn vào channel (mọi MEMBER đều ghim được, kể cả channel DM) */
  pinMessage: (channelId: string, messageId: string) => {
    return Http.post<SuccessResponse<{ message: PinnedMessage }>>(`/channels/${channelId}/pins`, {
      messageId,
    });
  },

  /** Bỏ ghim 1 tin nhắn khỏi channel (ai cũng bỏ ghim được) */
  unpinMessage: (channelId: string, messageId: string) => {
    return Http.delete<SuccessResponse<{ messageId: string }>>(`/channels/${channelId}/pins/${messageId}`);
  },

  /** Thu hồi tin nhắn của chính mình (soft delete ở server). */
  recallMessage: (channelId: string, messageId: string) => {
    return Http.delete<SuccessResponse<{ messageId: string }>>(
      `/channels/${channelId}/messages/${messageId}`,
    );
  },

  /** Xóa cuộc trò chuyện phía mình (kiểu WhatsApp) - người kia vẫn giữ lịch sử. */
  clearConversation: (channelId: string) => {
    return Http.delete<SuccessResponse<{ clearedUpToMessageId: string | null; clearedAt: string | null }>>(
      `/channels/${channelId}/messages`,
    );
  },

  /** Chỉnh sửa tin nhắn của chính mình. */
  editMessage: (channelId: string, messageId: string, content: string) => {
    return Http.patch<SuccessResponse<{ messageId: string; content: string; updatedAt: string }>>(
      `/channels/${channelId}/messages/${messageId}`,
      { content },
    );
  },

  /** Thả cảm xúc lên 1 tin nhắn. `unified` là canonical key (vd "1f44d"). */
  addReaction: (channelId: string, messageId: string, unified: string, shortcode?: string) => {
    return Http.post<SuccessResponse<{ messageId: string; reactions: MessageReaction[] }>>(
      `/channels/${channelId}/messages/${messageId}/reactions`,
      { unified, shortcode },
    );
  },

  /** Gỡ cảm xúc của chính mình khỏi 1 tin nhắn. */
  removeReaction: (channelId: string, messageId: string, unified: string) => {
    return Http.delete<SuccessResponse<{ messageId: string; reactions: MessageReaction[] }>>(
      `/channels/${channelId}/messages/${messageId}/reactions`,
      { params: { unified } },
    );
  },
};
