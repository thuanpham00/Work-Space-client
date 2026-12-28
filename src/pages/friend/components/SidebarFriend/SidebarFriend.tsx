import { useMemo } from "react";
import { Button, Tooltip } from "antd";
import styles from "./SidebarFriend.module.scss";
import { List, Clock3 } from "lucide-react";
import { useQuery } from "react-query";
import { friendApi } from "../../../../apis/friend.api";
import type { FriendDMChannelResponse, StatusUser } from "../../../../types/friend.type";
import { modeListFriend, useChannelStore } from "../../../../store/channelStore";
import { useUserStore } from "../../../../store/userStore";
import FriendCard from "../../../../components/FriendCard/FriendCard";
import { StatusRequest } from "../../../../types/user.type";
import type { LastMessageType } from "../../../../types/message.type";
import Loading from "../../../../components/Loading/Loading";
import { useUnreadStore } from "../../../../store/unreadStore";
import { usePreviewStore } from "../../../../store/previewStore";

const FriendItem = ({
  channelFriend,
  unreadCount,
  lastMessage,
}: {
  channelFriend: FriendDMChannelResponse;
  unreadCount: number;
  lastMessage: LastMessageType | null;
}) => {
  const chooseChannelFriend = useChannelStore((app) => app.chooseChannelFriend);
  const channelId = useChannelStore((app) => app.channelId);
  const isPending = channelFriend.dmRequestStatus === "PENDING";

  return (
    <button
      className="w-full"
      onClick={() => {
        chooseChannelFriend(channelFriend.channelId, channelFriend.name || "", modeListFriend.chat);
      }}
    >
      <div className="relative">
        <FriendCard
          displayName={channelFriend.friend.fullName || ""}
          avatar={channelFriend.friend.avatar || ""}
          status={channelFriend.friend.status as StatusUser}
          showStatus={true}
          selectedChannel={channelId}
          channelId={channelFriend.channelId}
          lastMessage={lastMessage}
          hasCount={unreadCount > 0}
          unreadCount={unreadCount}
        />
        {isPending && (
          <Tooltip title="Tin nhắn chờ">
            <span className={styles.pendingIcon}>
              <Clock3 size={14} />
            </span>
          </Tooltip>
        )}
      </div>
    </button>
  );
};

export default function SidebarFriend() {
  const chooseChannelFriend = useChannelStore((app) => app.chooseChannelFriend);
  const modeListFriendState = useChannelStore((app) => app.modeListFriend);
  const byChannelId = useUnreadStore((app) => app.byChannelId);
  const previewByChannelId = usePreviewStore((app) => app.previewByChannelId);
  const accessToken = useUserStore((app) => app.accessToken);

  const { data: dataChannelsFriends, isLoading } = useQuery({
    queryKey: ["friendsChannels", StatusRequest.ACCEPTED, accessToken, ""],
    queryFn: () => friendApi.getChannelsFriends({ search: "" }),
    enabled: Boolean(accessToken),
    staleTime: 1000 * 60 * 15, // 15 minutes
    keepPreviousData: true,
  });

  const channelsFriends = useMemo(() => {
    const rawChannels = (dataChannelsFriends?.data.data.channels ?? []) as FriendDMChannelResponse[];
    const merged = rawChannels.map((ch) => ({
      ...ch,
      lastMessage: previewByChannelId.get(ch.channelId) ?? ch.lastMessage,
    }));
    merged.sort((a, b) => {
      const ta = a.lastMessage?.createdAt ? Date.parse(a.lastMessage.createdAt) : 0;
      const tb = b.lastMessage?.createdAt ? Date.parse(b.lastMessage.createdAt) : 0;
      return tb - ta;
    });
    return merged;
  }, [dataChannelsFriends?.data.data.channels, previewByChannelId]);

  return (
    <div className={styles.layoutInner}>
      <Button
        type="link"
        onClick={() => {
          chooseChannelFriend("", "", modeListFriend.list);
        }}
        className={`${styles.buttonListFriend} ${modeListFriendState === "list" ? styles.buttonListFriendActive : ""}`}
        icon={<List size={16} />}
      >
        Danh sách bạn bè
      </Button>

      <div className="w-full h-0.5 bg-gray-500 my-2!"></div>

      <div className="flex items-center justify-between mb-1! w-full px-2">
        <h2 className={styles.layoutInnerTitleChat}>Tin nhắn trực tiếp</h2>
      </div>

      <div className={styles.layoutList}>
        {isLoading ? (
          <Loading tip="Đang tải..." size="default" />
        ) : channelsFriends.length === 0 ? (
          <div className="text-center text-xs text-gray-500 py-4">Chưa có tin nhắn trực tiếp nào</div>
        ) : (
          channelsFriends.map((channelFriend) => {
            const unreadCount = byChannelId.get(channelFriend.channelId)?.count ?? 0;
            return (
              <FriendItem
                key={channelFriend.channelId}
                channelFriend={channelFriend}
                unreadCount={unreadCount}
                lastMessage={channelFriend.lastMessage ?? null}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
