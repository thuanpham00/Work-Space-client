import type {
  BlockedUserResponse,
  CountStatusFriendsResponse,
  FriendDMChannelResponse,
  FriendResponse,
  FriendStatusRequestType,
} from "../types/friend.type";
import type { SuccessResponse } from "../types/utils.type";
import Http from "../utils/http";

export const friendApi = {
  getStatusFriends: (params: FriendStatusRequestType) => {
    return Http.get<SuccessResponse<{ friends: FriendResponse[]; total: number }>>("/friends", {
      params,
    });
  },

  getChannelsFriends: (params: { search: string }) => {
    return Http.get<SuccessResponse<{ channels: FriendDMChannelResponse[]; total: number }>>(
      "/friends/channels",
      {
        params,
      },
    );
  },

  getCountStatusFriends: () => {
    return Http.get<SuccessResponse<CountStatusFriendsResponse>>(`/friends/status/count`);
  },

  addFriend: (friendId: string) => {
    return Http.post<SuccessResponse<{ message: string }>>(`/friends/add`, { friendId });
  },

  blockUser: (friendId: string) => {
    return Http.post<SuccessResponse<null>>(`/friends/block`, { friendId });
  },

  unblockUser: (userId: string) => {
    return Http.delete<SuccessResponse<null>>(`/friends/block/${userId}`);
  },

  getBlockedUsers: () => {
    return Http.get<SuccessResponse<{ users: BlockedUserResponse[]; total: number }>>(`/friends/blocked`);
  },

  acceptFriend: (friendId: string) => {
    return Http.post<SuccessResponse<{ message: string }>>(`/friends/accept`, { friendId });
  },

  rejectedFriend: (friendId: string) => {
    return Http.post<SuccessResponse<{ message: string }>>(`/friends/reject`, { friendId });
  },
};
