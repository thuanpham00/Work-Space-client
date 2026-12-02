import { useRef } from "react";
import { Settings } from "lucide-react";
import { Button, Tooltip } from "antd";
import styles from "./InfoChannel.module.scss";
import type { Channel, ChannelMemberNickname, ChannelMember } from "../../../../types/channel.type";
import CustomizeChannel from "../../../../components/CustomizeChannel/CustomizeChannel";
import MediaChannel from "../../../../components/MediaChannel/MediaChannel";
import MemberChannel from "./section/MemberChannel";
import ChannelSettingsModal, {
  type ChannelSettingsModalRef,
} from "../ChannelSettingsModal/ChannelSettingsModal";
import type { Attachment } from "../../../../types/attachment.type";
import type { Pagination, QueryBase } from "../../../../types/query.type";

interface InfoChannelProps {
  channelDetail: Channel;
  accentChannel: string;
  backgroundUrlChannel: string;
  nickNames: ChannelMemberNickname[];
  members: ChannelMember[];
  attachments: Attachment[];
  pagination: Pagination;
  query: QueryBase;
  setQuery: (query: QueryBase) => void;
  fetchMore: () => void;
  isFetchingMore: boolean;
}

export default function InfoChannel({
  channelDetail,
  accentChannel,
  backgroundUrlChannel,
  nickNames,
  members,
  attachments,
  pagination,
  query,
  setQuery,
  fetchMore,
  isFetchingMore,
}: InfoChannelProps) {
  const channelSettingsModalRef = useRef<ChannelSettingsModalRef>(null);

  const handleOpenSettings = () => {
    channelSettingsModalRef.current?.handleOpen();
  };

  return (
    <aside className={styles.infoChannelSidebar}>
      <div className={styles.panelHeader}>
        <span className={styles.panelTitle}>Thông tin kênh</span>
        <Tooltip title="Cài đặt kênh">
          <Button type="text" onClick={handleOpenSettings} className={styles.settingsBtn}>
            <Settings size={18} />
          </Button>
        </Tooltip>
      </div>

      <CustomizeChannel
        channelDMDetail={channelDetail}
        backgroundUrlDM={backgroundUrlChannel}
        accentDM={accentChannel}
        nickNames={nickNames}
      />

      <MediaChannel
        attachments={attachments}
        pagination={pagination}
        fetchMore={fetchMore}
        query={query}
        setQuery={setQuery}
        isFetchingMore={isFetchingMore}
      />

      <MemberChannel members={members} />

      <ChannelSettingsModal
        ref={channelSettingsModalRef}
        channelId={channelDetail.id}
        channelName={channelDetail.name}
        onClose={() => console.log("Channel settings closed")}
      />
    </aside>
  );
}
