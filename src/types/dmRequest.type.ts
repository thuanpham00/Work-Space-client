/** Một request tin nhắn chờ (mirror `GET /channels/requests` và `dm_request_received`). */
export interface DMRequestItem {
  channelId: string;
  sender: {
    id: string;
    username: string;
    displayName?: string | null;
    fullName: string;
    avatar: string | null;
  } | null;
  lastMessage: {
    id: string;
    content: string;
    createdAt: string;
    messageType: string;
    senderId: string;
  } | null;
  /** Số tin chưa đọc trong request (chỉ dùng cho hiển thị, server không persist riêng từng tin). */
  unread?: boolean;
}

export interface DMRequestReceivedPayload {
  channelId: string;
  /** Người gửi tin đầu (để phân biệt chiều nhận / chiều gửi). */
  actorId?: string;
  sender: DMRequestItem["sender"];
  lastMessage: DMRequestItem["lastMessage"];
  count: number;
}

export interface DMRequestResolvedPayload {
  channelId: string;
  status: "ACCEPTED" | "DECLINED";
  count: number;
}
