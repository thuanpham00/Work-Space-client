import { useMemo, useRef, useState } from "react";
import styles from "./SidebarWorkSpace.module.scss";
import {
  WorkspaceMemberRole,
  ChannelCreationPolicy,
  type WorkspaceType,
} from "../../../../types/workspace.type";
import { Button, Tooltip } from "antd";
import { ChevronRight, FolderPlus, Hash, Lock, Pencil, Plus, Settings } from "lucide-react";
import { CategoryChannelModal } from "../CategoryChannelModal/CategoryChannelModal";
import { useChannelStore } from "../../../../store/channelStore";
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

  const [collapsedCategoryIds, setCollapsedCategoryIds] = useState<Set<string>>(() => new Set());

  const toggleCategory = (categoryId: string) => {
    setCollapsedCategoryIds((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  };

  if (!data) return null;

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
        {groups.map((group) => {
          const isCollapsed = collapsedCategoryIds.has(group.id);
          const visibleChannels = isCollapsed
            ? group.channels.filter((ch) => (byChannelId.get(ch.id)?.count ?? 0) > 0)
            : group.channels;

          return (
          <div className={styles.swGroup} key={group.id}>
            <div
              className={styles.swGroupHeader}
              role="button"
              tabIndex={0}
              aria-expanded={!isCollapsed}
              aria-label={`${isCollapsed ? "Mở" : "Đóng"} chủ đề ${group.name}`}
              onClick={() => toggleCategory(group.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  toggleCategory(group.id);
                }
              }}
            >
              <ChevronRight
                size={14}
                className={`${styles.swCaret} ${isCollapsed ? "" : styles.swCaretOpen}`}
              />
              <span className={styles.swGroupTitle}>{group.name}</span>

              {isWorkspaceOwner && (
                <Button
                  type="link"
                  className="p-0!"
                  title="Chỉnh sửa chủ đề"
                  aria-label="Chỉnh sửa chủ đề"
                  onClick={(event) => {
                    event.stopPropagation();
                    modalCategoryChannelRef.current?.handleUpdate(group);
                  }}
                  onKeyDown={(event) => event.stopPropagation()}
                >
                  <Pencil size={14} />
                </Button>
              )}
            </div>

            <ul className={styles.swChannels}>
              {visibleChannels.map((ch) => {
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
          );
        })}
      </div>

      <CategoryChannelModal ref={modalCategoryChannelRef} onClose={() => {}} />

      <ChannelModal ref={modalChannelRef} onClose={() => {}} />

      <WorkspaceSettingsModal
        ref={modalWorkspaceSettingsRef}
        workspaceId={workspaceId}
        workspaceName={data.name}
      />
    </aside>
  );
}
