import type { ChannelProfile } from "../types/channel.type";
import type { SuccessResponse } from "../types/utils.type";
import Http from "../utils/http";

export const channelInviteApi = {
  getInvite: (token: string) => {
    // Trang Invite tự render UI lỗi (404 = link hết hạn / không hợp lệ) → tắt toast mặc định.
    return Http.get<SuccessResponse<{ channel: ChannelProfile }>>(`/channel-invites/${token}`, {
      silentOnError: true,
    });
  },
};
