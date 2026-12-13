/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/set-state-in-effect */
import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { App, Button, Empty, Input, Modal, Spin, Tabs } from "antd";
import { Check, Clock, Copy, Link as LinkIcon, Search, UserPlus, UserRoundPlus, X } from "lucide-react";
import styles from "./ChannelMemberModal.module.scss";
import type { Pagination, QueryBase } from "../../../../types/query.type";
import AvatarFallback from "../../../../components/AvatarFallback/AvatarFallback";
import { useDebounce } from "../../../../Hooks/useDebounce";
import { useChannelStore } from "../../../../store/channelStore";
import { ChannelMemberRole, type ChannelRequestItem } from "../../../../types/channel.type";
import { channelApi } from "../../../../apis/channel.api";
import { useMutation, useQuery, useQueryClient } from "react-query";
import type { UserBasic } from "../../../../types/user.type";
import { LIMIT, PAGE } from "../../../../constants/config";
import Loading from "../../../../components/Loading/Loading";
import { WorkspaceMemberStatus } from "../../../../types/workspace.type";
import { WorkspaceStatusPill } from "../../../../components/WorkspaceStatusPill/WorkspaceStatusPill";

export interface WorkspaceMemberModalRef {
  handleOpen: () => void;
}

const MemberItem = ({
  member,
  channelId,
  onInvited,
}: {
  member: UserBasic;
  channelId: string;
  onInvited: () => void;
}) => {
  const queryClient = useQueryClient();
  const displayName = member.fullName || member.username || "Người dùng";

  const inviteMutation = useMutation({
    mutationFn: () => channelApi.inviteUserToChannel(channelId, { userId: member.id }),
    onSuccess: () => {
      onInvited();
      queryClient.invalidateQueries({ queryKey: ["ChannelRequestList", channelId] });
    },
  });

  const revokeInviteMutation = useMutation({
    mutationFn: () => channelApi.revokeInvite(channelId, member.id),
    onSuccess: () => {
      onInvited();
      queryClient.invalidateQueries({ queryKey: ["ChannelRequestList", channelId] });
    },
  });

  const renderAction = () => {
    switch (member.status) {
      case WorkspaceMemberStatus.PENDING_INVITE:
        return (
          <Button
            type="primary"
            className={styles.friendRequestBtn}
            loading={revokeInviteMutation.isLoading}
            onClick={() => revokeInviteMutation.mutate()}
            icon={<X size={14} />}
          >
            Hủy
          </Button>
        );
      case WorkspaceMemberStatus.PENDING_REQUEST:
        return (
          <Button
            type="primary"
            className={styles.friendRequestBtn}
            disabled={true}
            icon={<Clock size={14} />}
          >
            Đợi duyệt
          </Button>
        );
      case null:
      case WorkspaceMemberStatus.LEFT:
      case WorkspaceMemberStatus.CANCELED:
        return (
          <Button
            type="primary"
            className={styles.friendRequestBtn}
            loading={inviteMutation.isLoading}
            onClick={() => inviteMutation.mutate()}
            icon={<UserPlus size={14} />}
          >
            Mời
          </Button>
        );
      default:
        return null;
    }
  };

  return (
    <div className={styles.wmMemberItem}>
      <AvatarFallback src={member.avatar} alt={displayName} size={36} showStatus={false} />
      <div className={styles.wmMemberInfo}>
        <div className={styles.wmMemberName}>{displayName}</div>
        <div className={styles.wmMemberEmail}>@{member.username}</div>
      </div>

      {renderAction()}
    </div>
  );
};

const InviteLinkSection = ({ link, expiresAt }: { link: string; expiresAt: string | null }) => {
  const { notification } = App.useApp();
  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      notification.success({
        message: "Đã sao chép link mời",
        placement: "topRight",
        duration: 4,
      });
    } catch (error) {
      console.error("Copy failed", error);
    }
  };

  return (
    <div className={styles.inviteLinkWrap}>
      <div className={styles.inviteLinkLabel}>
        <LinkIcon size={16} />
        <span>Link mời</span>
      </div>
      <div className={styles.inviteLinkRow}>
        <Input value={link} readOnly className={styles.inviteLinkInput} />
        <button
          type="button"
          className={styles.inviteLinkCopy}
          onClick={handleCopyInviteLink}
          aria-label="Sao chép link"
        >
          <Copy size={16} />
        </button>
      </div>
      <div className={styles.inviteLinkHint}>
        {expiresAt === null
          ? "Link mời không hết hạn"
          : `Link mời sẽ hết hạn vào ${new Date(expiresAt).toLocaleDateString("vi-VN")}. Bạn có thể tạo link mới bất cứ lúc nào.`}
      </div>
    </div>
  );
};

const InviteRequestItem = ({ request }: { request: ChannelRequestItem }) => {
  const displayName = request.fullName || request.username || "Người dùng";

  return (
    <div className={styles.wmMemberItem}>
      <AvatarFallback src={request.avatar} alt={displayName} size={36} showStatus={false} />
      <div className={styles.wmMemberInfo}>
        <div className={styles.wmMemberName}>{displayName}</div>
        <div className={styles.wmMemberEmail}>
          @{request.username}
          {request.invitedByName && <span> · mời bởi {request.invitedByName}</span>}
        </div>
      </div>
      <WorkspaceStatusPill
        workspaceStatus={WorkspaceMemberStatus.PENDING_INVITE}
        labelOverride={{ [WorkspaceMemberStatus.PENDING_INVITE]: "Lời mời" }}
      />
    </div>
  );
};

const JoinRequestItem = ({
  request,
  channelId,
  onResolved,
}: {
  request: ChannelRequestItem;
  channelId: string;
  onResolved: () => void;
}) => {
  const displayName = request.fullName || request.username;

  const approveMutation = useMutation({
    mutationFn: () => channelApi.approveJoinRequest(channelId, request.userId),
    onSuccess: () => {
      onResolved();
    },
  });

  const rejectMutation = useMutation({
    mutationFn: () => channelApi.rejectJoinRequest(channelId, request.userId),
    onSuccess: () => {
      onResolved();
    },
  });

  const isMutating = approveMutation.isLoading || rejectMutation.isLoading;

  return (
    <div className={styles.wmMemberItem}>
      <AvatarFallback src={request.avatar} alt={displayName} size={36} showStatus={false} />
      <div className={styles.wmMemberInfo}>
        <div className={styles.wmMemberName}>{displayName}</div>
        <div className={styles.wmMemberEmail}>
          @{request.username}
          {request.requestedById && <span> · yêu cầu tham gia</span>}
        </div>
      </div>
      <div className={styles.wmPendingActions}>
        <Button
          type="primary"
          size="small"
          className={styles.friendRequestBtn}
          loading={approveMutation.isLoading}
          disabled={isMutating}
          onClick={() => approveMutation.mutate()}
          icon={<Check size={14} />}
        >
          Duyệt
        </Button>
        <Button
          size="small"
          type="default"
          danger
          className={styles.friendRequestBtnDanger}
          loading={rejectMutation.isLoading}
          disabled={isMutating}
          onClick={() => rejectMutation.mutate()}
          icon={<X size={14} />}
        >
          Từ chối
        </Button>
      </div>
    </div>
  );
};

const ChannelMemberModal = forwardRef<WorkspaceMemberModalRef>((_, ref) => {
  const channelRole = useChannelStore((app) => app.channelRole);
  const channelId = useChannelStore((app) => app.channelId);
  const channelName = useChannelStore((app) => app.channelName);
  const isPrivate = useChannelStore((app) => app.isPrivate);
  const isAdminChannelOrOwner =
    channelRole === ChannelMemberRole.ADMIN || channelRole === ChannelMemberRole.OWNER;

  // Quyền theo nghiệp vụ:
  // - Mời bạn bè (cấp quyền truy cập): Admin mọi kênh, Member chỉ kênh public
  // - Lời duyệt (duyệt/từ chối): chỉ Admin ở mọi kênh
  const canInvite = isAdminChannelOrOwner || !isPrivate;
  const canApprove = isAdminChannelOrOwner;
  const hasAnyTab = canInvite || canApprove;

  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"invite" | "pending">("invite");
  const [searchKeyword, setSearchKeyword] = useState("");

  const [query, setQuery] = useState<QueryBase>({ page: 1, limit: LIMIT, search: "" });
  const [inviteItems, setInviteItems] = useState<UserBasic[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, totalPages: 0 });

  const debouncedSearchKeyword = useDebounce(searchKeyword, 500);

  useEffect(() => {
    setQuery((prev) => ({ ...prev, search: debouncedSearchKeyword }));
  }, [debouncedSearchKeyword]);

  useImperativeHandle(ref, () => ({
    handleOpen: () => {
      setOpen(true);
      // Mở tab đầu tiên mà user thực sự có quyền
      setActiveTab(canInvite ? "invite" : "pending");
      setSearchKeyword("");
      setQuery({ page: 1, limit: LIMIT, search: "" });
    },
  }));

  const {
    data: dataChannelRequestList,
    isFetching: isFetchingChannelRequestList,
    refetch: refetchChannelRequestList,
  } = useQuery({
    queryKey: ["ChannelRequestList", channelId],
    queryFn: () => channelApi.getRequestListChannel(channelId),
    enabled: Boolean(channelId) && open && canApprove,
    keepPreviousData: true,
    staleTime: 1000 * 60 * 5,
  });

  const channelRequests = dataChannelRequestList?.data.data.requests ?? [];
  const sortedChannelRequests = [...channelRequests].sort((a, b) => {
    if (a.type === b.type) return 0;
    return a.type === "invite" ? -1 : 1; // invite trước, join sau
  });

  const {
    data: dataFriendInvite,
    isFetching: isFetchingFriendInvite,
    refetch: refetchFriendInvite,
  } = useQuery({
    queryKey: ["friendInviteChannel", channelId, query],
    queryFn: () => channelApi.getFriendsInviteChannel(channelId, query),
    enabled: Boolean(channelId) && open && canInvite,
    keepPreviousData: true,
    staleTime: 1000 * 60 * 5,
  });

  const friendInvite = dataFriendInvite?.data.data.friends ?? [];
  const totalPages = dataFriendInvite?.data.data.totalPages ?? 1;
  const page = dataFriendInvite?.data.data.page ?? 1;
  const hasMore = pagination.page < pagination.totalPages;

  const handleInvited = () => {
    refetchFriendInvite();
  };

  const handleRequestResolved = () => {
    refetchChannelRequestList();
    refetchFriendInvite();
  };

  const { data: dataLinkInvite } = useQuery({
    queryKey: ["linkInviteChannel", channelId],
    queryFn: () => channelApi.getLinkInviteChannel(channelId),
    enabled: Boolean(channelId) && open && canInvite,
    keepPreviousData: true,
    staleTime: 1000 * 60 * 5,
  });

  const linkInvite = dataLinkInvite?.data.data.url ?? "";
  const expiresAt = dataLinkInvite?.data.data.expiresAt ?? null;

  useEffect(() => {
    if (!dataFriendInvite) return;
    if (query.page === PAGE) {
      setInviteItems(friendInvite);
    } else {
      setInviteItems((prev) => [...prev, ...friendInvite]);
    }
    setPagination({ page: page, totalPages: totalPages });
  }, [dataFriendInvite, query.page]);

  const handleLoadMore = () => {
    setQuery((prev) => ({ ...prev, page: prev.page + 1 }));
  };

  const tabsItems = [
    ...(canInvite
      ? [
          {
            key: "invite",
            label: "Mời bạn bè",
          },
        ]
      : []),
    ...(canApprove
      ? [
          {
            key: "pending",
            label: (
              <span className={styles.wmTabLabel}>
                Lời duyệt
                {sortedChannelRequests.length > 0 && (
                  <span className={styles.wmTabBadge}>{sortedChannelRequests.length}</span>
                )}
              </span>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <Modal
        open={open}
        onCancel={() => setOpen(false)}
        width={480}
        className={styles.wmModal}
        centered
        mask={{ closable: false }}
        footer={null}
      >
        <div className={styles.wmHeader}>
          <div className={styles.wmHeaderLeft}>
            <div className={styles.wmHeaderIcon}>
              <UserRoundPlus size={20} />
            </div>
            <div className={styles.wmHeaderInfo}>
              <div className={styles.wmHeaderTitle}>Mời bạn bè vào kênh {channelName}</div>
              <div className={styles.wmHeaderSubtitle}>Chia sẻ kênh với bạn bè của bạn</div>
            </div>
          </div>
        </div>

        {tabsItems.length > 0 && (
          <Tabs
            activeKey={activeTab}
            onChange={(key) => setActiveTab(key as "invite" | "pending")}
            className={styles.wmTabs}
            items={tabsItems}
          />
        )}

        <div className={styles.wmBody}>
          {!hasAnyTab ? (
            <div className={styles.wmMemberList}>
              <Empty
                description={
                  <span>
                    Bạn không có quyền quản lý thành viên kênh riêng tư này.
                    <br />
                    Chỉ quản trị viên kênh mới có thể mời bạn bè hoặc duyệt lời mời.
                  </span>
                }
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                className={styles.wmEmpty}
              />
            </div>
          ) : (
            <>
              {activeTab === "invite" && canInvite && (
                <>
                  <div className={styles.wmFilters}>
                    <Input
                      placeholder="Tìm kiếm theo tên, username..."
                      prefix={<Search size={16} style={{ color: "var(--color-text-secondary)" }} />}
                      value={searchKeyword}
                      onChange={(e) => setSearchKeyword(e.target.value)}
                      className={styles.wmSearch}
                      allowClear
                    />
                  </div>

                  {isFetchingFriendInvite && inviteItems.length === 0 ? (
                    <Loading tip="Đang tải..." size="default" />
                  ) : inviteItems.length > 0 ? (
                    <>
                      <div className={styles.wmMemberList}>
                        {inviteItems.map((member) => (
                          <MemberItem
                            key={member.id}
                            member={member}
                            channelId={channelId}
                            onInvited={handleInvited}
                          />
                        ))}
                      </div>

                      {hasMore && (
                        <div className={styles.wmLoadMore}>
                          <button
                            className={styles.loadMore}
                            onClick={handleLoadMore}
                            disabled={isFetchingFriendInvite}
                          >
                            {isFetchingFriendInvite ? "Đang tải..." : "Xem thêm"}
                          </button>
                        </div>
                      )}

                      <InviteLinkSection link={linkInvite} expiresAt={expiresAt} />
                    </>
                  ) : (
                    <>
                      <Empty
                        description="Không tìm thấy bạn bè nào"
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        className={styles.wmEmpty}
                      />
                      <InviteLinkSection link={linkInvite} expiresAt={expiresAt} />
                    </>
                  )}
                </>
              )}

              {activeTab === "pending" && canApprove && (
                <div className={styles.wmMemberList}>
                  {isFetchingChannelRequestList ? (
                    <div className={styles.wmPendingLoading}>
                      <Spin />
                    </div>
                  ) : sortedChannelRequests.length === 0 ? (
                    <Empty
                      description="Không có yêu cầu nào đang chờ"
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      className={styles.wmEmpty}
                    />
                  ) : (
                    sortedChannelRequests.map((request) => {
                      if (request.type === "invite") {
                        return <InviteRequestItem key={request.userId} request={request} />;
                      }

                      return (
                        <JoinRequestItem
                          key={request.userId}
                          request={request}
                          channelId={channelId}
                          onResolved={handleRequestResolved}
                        />
                      );
                    })
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </Modal>
    </>
  );
});

export default ChannelMemberModal;
