import { useMemo, useRef } from "react";
import styles from "./SidebarWorkSpace.module.scss";
import {
  WorkspaceMemberRole,
  ChannelCreationPolicy,
  type WorkspaceType,
} from "../../../../types/workspace.type";
import { Button, Tooltip } from "antd";
import { FolderPlus, Hash, Lock, Pencil, Plus, Settings, UserRoundPlus } from "lucide-react";
import { CategoryChannelModal } from "../CategoryChannelModal/CategoryChannelModal";
import { queryClient } from "../../../../main";
import { useChannelStore } from "../../../../store/channelStore";
import type { WorkspaceMemberModalRef } from "../ChannelMemberModal/ChannelMemberModal";
import ChannelMemberModal from "../ChannelMemberModal/ChannelMemberModal";
import { ChannelModal } from "../ChannelModal/ChannelModal";
import { useUnreadStore } from "../../../../store/unreadStore";
import WorkspaceSettingsModal, {
  type WorkspaceSettingsModalRef,
} from "../WorkspaceSettingsModal/WorkspaceSettingsModal";

interface SidebarWorkSpaceProps {
  data: WorkspaceType;
  workspaceId: string;
}

export default function SidebarWorkSpace({ data, workspaceId }: SidebarWorkSpaceProps) {
  const modalCategoryChannelRef = useRef<CategoryChannelModal>(null);
  const modalChannelRef = useRef<ChannelModal>(null);
  const modalMemberRef = useRef<WorkspaceMemberModalRef>(null);
  const modalWorkspaceSettingsRef = useRef<WorkspaceSettingsModalRef>(null);
  const byChannelId = useUnreadStore((app) => app.byChannelId);
  const channelId = useChannelStore((app) => app.channelId);
  const workSpaceIdInStore = useChannelStore((app) => app.workSpaceId);
  const workSpaceRoleInStore = useChannelStore((app) => app.workSpaceRole);
  const chooseChannelWorkspace = useChannelStore((app) => app.chooseChannelWorkspace);

  const workSpaceRole = workSpaceIdInStore === workspaceId ? workSpaceRoleInStore : data.role;

  const isWorkspaceOwner = workSpaceRole === WorkspaceMemberRole.OWNER;
  const canCreateChannel =
    isWorkspaceOwner || data.channelCreationPolicy === ChannelCreationPolicy.ALL_MEMBERS;

  const groups = useMemo(
    () => data?.categories.sort((a, b) => a.position - b.position) ?? [],
    [data?.categories],
  );

  const firstChannelId = useMemo(() => {
    return groups.flatMap((group) => group.channels)[0]?.id ?? "";
  }, [groups]);

  const activeChannelId =
    workSpaceIdInStore === workspaceId && groups.flatMap((g) => g.channels).some((c) => c.id === channelId)
      ? channelId
      : firstChannelId;

  if (!data) return null;

  const refreshDataWorkspaceDetail = () => {
    queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] });
  };

  return (
    <aside className={styles.swSidebar}>
      <div className={styles.swTop}>
        <div className={styles.swTitleRow}>
          <div className={styles.swTitle}>{data.name}</div>
          <div className={styles.swTitleActions}>
            {isWorkspaceOwner && (
              <Tooltip title="Cài đặt workspace">
                <Button
                  type="text"
                  onClick={() => modalWorkspaceSettingsRef.current?.handleOpen()}
                  className={styles.swMemberBtn}
                  title="Cài đặt workspace"
                  aria-label="Cài đặt workspace"
                >
                  <Settings size={18} />
                </Button>
              </Tooltip>
            )}
            <Tooltip title="Thành viên của kênh">
              <Button
                type="text"
                className={styles.swMemberBtn}
                onClick={() => modalMemberRef.current?.handleOpen()}
                aria-label="Xem thành viên kênh"
              >
                <UserRoundPlus size={18} />
              </Button>
            </Tooltip>
          </div>
        </div>

        {(isWorkspaceOwner || canCreateChannel) && (
          <div className={styles.swGroupActions}>
            {isWorkspaceOwner && (
              <Button
                type="primary"
                className={`${styles.swPrimaryAction} ${styles.swTopicAction}`}
                onClick={() => modalCategoryChannelRef.current?.handleCreate(data.id)}
                aria-label="Thêm chủ đề mới"
                title="Thêm chủ đề mới"
              >
                <FolderPlus size={16} />
                <span className={styles.swActionLabel}>Chủ đề</span>
              </Button>
            )}

            {canCreateChannel && (
              <Button
                type="primary"
                className={`${styles.swPrimaryAction} ${styles.swChannelAction}`}
                onClick={() => modalChannelRef.current?.handleCreate(data.id)}
                aria-label="Thêm kênh chat mới"
                title="Thêm kênh chat mới"
              >
                <Plus size={14} />
                <span className={styles.swActionLabel}>Kênh chat</span>
              </Button>
            )}
          </div>
        )}
      </div>

      <div className={styles.swList}>
        {groups.map((group) => (
          <div className={styles.swGroup} key={group.id}>
            <div className={styles.swGroupHeader}>
              <span className={styles.swGroupTitle}>{group.name}</span>

              {isWorkspaceOwner && (
                <Button
                  type="link"
                  className="p-0!"
                  title="Chỉnh sửa chủ đề"
                  aria-label="Chỉnh sửa chủ đề"
                  onClick={() => modalCategoryChannelRef.current?.handleUpdate(group)}
                >
                  <Pencil size={14} />
                </Button>
              )}
            </div>

            <ul className={styles.swChannels}>
              {group.channels.map((ch) => {
                const unreadCount = byChannelId.get(ch.id)?.count ?? 0;
                const hasUnread = unreadCount > 0;
                return (
                  <li
                    key={ch.id}
                    className={`${styles.swChannel} ${activeChannelId === ch.id ? styles.swSelected : ""} ${hasUnread ? styles.swHasUnread : ""}`}
                    onClick={() => {
                      chooseChannelWorkspace(
                        data.id,
                        ch.id,
                        ch.name || "",
                        data.role as WorkspaceMemberRole,
                        ch.role,
                        ch.isPrivate,
                      );
                    }}
                    title={ch.name}
                  >
                    {ch.isPrivate ? (
                      <Lock className={styles.swHash} size={16} />
                    ) : (
                      <Hash className={styles.swHash} size={16} />
                    )}
                    <span className={styles.swName}>{ch.name}</span>
                    {hasUnread && (
                      <span className={styles.swBadge}>{unreadCount > 99 ? "99+" : unreadCount}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <CategoryChannelModal
        ref={modalCategoryChannelRef}
        onSubmitOk={() => refreshDataWorkspaceDetail()}
        onClose={() => {}}
      />

      <ChannelModal
        ref={modalChannelRef}
        onSubmitOk={() => refreshDataWorkspaceDetail()}
        onClose={() => {}}
      />

      <ChannelMemberModal ref={modalMemberRef} />

      <WorkspaceSettingsModal
        ref={modalWorkspaceSettingsRef}
        workspaceId={workspaceId}
        workspaceName={data.name}
      />
    </aside>
  );
}
