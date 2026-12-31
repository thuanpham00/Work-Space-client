/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect } from "react";
import { App } from "antd";
import { useQueryClient } from "react-query";
import { useBaseStore } from "../../store/baseStore";
import { useUserStore } from "../../store/userStore";
import {
  SOCKET_LISTEN_EVENT,
  type ChannelCreatedPayload,
  type ChannelClearedPayload,
  type ChannelRoleUpdatedPayload,
  type ChannelUpdatedPayload,
  type WorkspaceCategoriesUpdatedPayload,
  type WorkspaceClosedPayload,
  type WorkspaceUpdatedPayload,
} from "../events";
import type {
  ChannelInviteResolvedPayload,
  ChannelInviteRevokedPayload,
  ChannelInviteWithdrawnPayload,
  ChannelInvitedPayload,
  ChannelMemberKickedPayload,
  ChannelRequestCancelledPayload,
  ChannelRequestResolvedPayload,
  ChannelRequestSentPayload,
  ChannelRequestWithdrawnPayload,
} from "../../types/channel.type";
import type { ChannelDeletedPayload, ChannelLinkUpdatedPayload, ChannelMemberLeftPayload, ChannelMemberRemovedPayload } from "../events";
import { useChannelStore } from "../../store/channelStore";
import { useConversationStore } from "../../store/conversationStore";
import { useUnreadStore } from "../../store/unreadStore";
import { usePreviewStore } from "../../store/previewStore";
import { ChannelCreationPolicy } from "../../types/workspace.type";

/**
 * Socket cho toàn bộ event liên quan đến channel (không phụ thuộc channelId đang mở):
 * - membership : B nhận resolved, A nhận withdrawn.
 * - metadata  : `channel_updated` / `channel_member_role_updated` / `channel_role_updated`.
 * - workspace  : `workspace_updated` (tên / mô tả / avatar / policy của workspace).
 *
 * Mỗi event đều invalidate cache (staleTime 5-15p) + toast nếu user cần biết.
 */
export function useSocketChannel() {
  const socket = useBaseStore((state) => state.socket);
  const accessToken = useUserStore((state) => state.accessToken);
  const currentUserId = useUserStore((state) => state.user?.id);
  const { notification } = App.useApp();
  const queryClient = useQueryClient();
  const channelId = useChannelStore((state) => state.channelId);
  const updateChannelMeta = useChannelStore((state) => state.updateChannelMeta);
  const updateChannelRole = useChannelStore((state) => state.updateChannelRole);

  useEffect(() => {
    if (!socket || !accessToken) return;

    // Refresh list duyệt + list mời
    // Link invite cũng nằm chung nhóm: link chỉ tồn tại khi user còn quyền mời
    // (`canInvite` phụ thuộc `channelRole` + `isPrivate` trong store).
    const invalidateChannelRequest = (channelId: string) => {
      queryClient.invalidateQueries({ queryKey: ["ChannelRequestList", channelId] });
      queryClient.invalidateQueries({ queryKey: ["friendInviteChannel", channelId] });
      queryClient.invalidateQueries({ queryKey: ["linkInviteChannel", channelId] });
    };

    // Refresh sidebar/workspace
    // `workspaceMembersTree` (tab "Tổng thành viên" của WorkspaceSettingsModal)
    // chứa categories → channels (name / isPrivate / memberCount) → members (role)
    // → mọi thay đổi về channel / membership / role đều làm tree sai.
    const invalidateWorkspace = (workspaceId: string) => {
      queryClient.invalidateQueries({ queryKey: ["workspaceList", accessToken] });
      queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["workspace-categories", workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["workspaceMembersTree", workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["unreadChannel", accessToken] });
      // Thành viên workspace đổi → danh sách máy chủ chung đổi.
      queryClient.invalidateQueries({ queryKey: ["mutual"] });
      queryClient.invalidateQueries({ queryKey: ["forwardTargets"] });
    };

    /**
     * Refresh riêng cây thành viên (khi biến động 1 channel, không cần refresh cả workspace).
     * DM channel không thuộc workspace nào → bỏ qua (workspaceId = null).
     */
    const invalidateWorkspaceTree = (workspaceId: string | null) => {
      queryClient.invalidateQueries({ queryKey: ["workspaceMembersTree", workspaceId] });
      // Panel info channel đọc số thành viên / danh sách từ ["infoChannel"].
      queryClient.invalidateQueries({ queryKey: ["infoChannel"] });
    };

    // Refresh chuông
    const invalidateNotification = () => {
      queryClient.invalidateQueries({ queryKey: ["notificationList", accessToken] });
    };

    // Refresh invite (match prefix "invite")
    const invalidateInvite = () => {
      queryClient.invalidateQueries({ queryKey: ["invite"] });
    };

    // 1. B được mời → toast + refresh chuông/invite
    const handleChannelInvited = (data: ChannelInvitedPayload) => {
      notification.info({
        message: "Bạn được mời vào kênh",
        description: `${data.invitedByName} đã mời bạn vào ${data.channelName ?? "kênh chat"}`,
        placement: "topRight",
        duration: 4,
      });

      invalidateNotification();
      invalidateInvite();
    };

    // 2. Lời mời bị thu hồi → refresh chuông/invite
    const handleChannelInviteRevoked = (_data: ChannelInviteRevokedPayload) => {
      invalidateNotification();
      invalidateInvite();
    };

    // 3. B gửi yêu cầu → toast + refresh chuông/invite
    const handleChannelRequestSent = (data: ChannelRequestSentPayload) => {
      notification.info({
        message: "Yêu cầu tham gia được gửi",
        description: `Bạn đã gửi yêu cầu tham gia ${data.channelName ?? "kênh chat"}`,
        placement: "topRight",
        duration: 4,
      });
      invalidateNotification();
      invalidateInvite();
    };

    // 4. B hủy yêu cầu → refresh chuông/invite (đồng bộ tab khác)
    const handleChannelRequestCancelled = (_data: ChannelRequestCancelledPayload) => {
      invalidateNotification();
      invalidateInvite();
    };

    // 5. B accept/reject (tab khác của B) → accept: refresh workspace + toast; reject: gỡ trạng thái invite
    const handleChannelInviteResolved = (data: ChannelInviteResolvedPayload) => {
      const isAccepted = data.action === "accepted";

      if (isAccepted) {
        if (data.workspaceId) invalidateWorkspace(data.workspaceId);
        invalidateNotification();
        queryClient.invalidateQueries({ queryKey: ["channelDetail", data.channelId, accessToken] });

        notification.success({
          message: "Đã tham gia kênh",
          description: `Bạn đã tham gia kênh ${data.channelName ?? "kênh chat"}`,
          placement: "topRight",
          duration: 4,
        });
      } else {
        invalidateNotification();
      }
      invalidateInvite();
    };

    // 6. B được duyệt/từ chối → toast + refresh (accept thêm workspace)
    const handleChannelRequestResolved = (data: ChannelRequestResolvedPayload) => {
      const isAccepted = data.action === "approved";

      if (isAccepted) {
        invalidateWorkspace(data.workspaceId as string);
        queryClient.invalidateQueries({ queryKey: ["channelDetail", data.channelId, accessToken] });
      }
      notification[isAccepted ? "success" : "error"]({
        message: isAccepted ? "Yêu cầu tham gia đã được duyệt" : "Yêu cầu tham gia bị từ chối",
        description: `${data.resolvedByName} đã ${isAccepted ? "duyệt" : "từ chối"} yêu cầu vào ${data.channelName ?? "kênh chat"}`,
        placement: "topRight",
        duration: 4,
      });
      invalidateNotification();
      invalidateInvite();
    };

    // 7. A: biến động join-request (requested/cancelled/approved/rejected) → requested toast, approved refresh channelDetail
    const handleChannelRequestWithdrawn = (data: ChannelRequestWithdrawnPayload) => {
      if (data.action === "requested") {
        notification.info({
          message: "Bạn có yêu cầu tham gia kênh",
          description: `${data.requesterName} đã gửi yêu cầu tham gia ${data.channelName ?? "kênh chat"}`,
          placement: "topRight",
          duration: 4,
        });
      }

      if (data.action === "approved") {
        if (data.workspaceId) invalidateWorkspace(data.workspaceId);
        queryClient.invalidateQueries({ queryKey: ["channelDetail", data.channelId, accessToken] });
      }

      invalidateNotification();
      invalidateChannelRequest(data.channelId);
    };

    // 8. A: B accept/reject invite → toast + refresh list + channelDetail (nếu accepted)
    const handleChannelInviteWithdrawn = (data: ChannelInviteWithdrawnPayload) => {
      const isAccepted = data.action === "accepted";
      const actorName = data.actorName ?? "Người dùng";

      notification[isAccepted ? "success" : "info"]({
        message: isAccepted ? "Có thành viên mới tham gia" : "Lời mời bị từ chối",
        description: isAccepted
          ? `${actorName} đã tham gia ${data.channelName ?? "kênh chat"}`
          : `${actorName} đã từ chối lời mời vào ${data.channelName ?? "kênh chat"}`,
        placement: "topRight",
        duration: 4,
      });

      invalidateNotification();
      invalidateChannelRequest(data.channelId);

      // Chỉ khi B ACCEPT lời mời (thực sự vào kênh) mới đổi cây thành viên.
      // rejected → B từ chối, không vào kênh → tree không đổi.
      if (isAccepted) {
        invalidateWorkspaceTree(data.workspaceId);
        queryClient.invalidateQueries({ queryKey: ["channelDetail", data.channelId, accessToken] });
      }
    };

    /**
     * 9. `channel_updated` — server emit cho TỪNG member ACTIVE của channel (room `user:{id}`),
     *    nên user KHÔNG mở channel cũng phải nhận được → listener phải ở global hook.
     *
     *    Payload: `{ id, name, isPrivate, role, workspaceId }`
     *    (role = role CỦA CHÍNH user nhận; workspaceId = null với DM channel)
     *    - `channelDetail` → header/empty-state của channel đang mở (tên, icon 🔒/Hash)
     *    - `workspace`    → sidebar (tên kênh, icon riêng tư) — cần `workspaceId`, KHÔNG phải `data.id`
     *    - store         → `channelName` / `isPrivate` / `channelRole` cho UI đọc trực tiếp
     *
     *    Khi server vừa tạo notification (đổi thông tin / đổi riêng tư) → payload có
     *    thêm `action` → toast cho user + refresh chuông.
     */
    const handleChannelUpdated = (data: ChannelUpdatedPayload) => {
      queryClient.invalidateQueries({ queryKey: ["channelDetail", data.id, accessToken] });
      queryClient.invalidateQueries({ queryKey: ["infoChannel", data.id] });
      queryClient.invalidateQueries({ queryKey: ["workspaceList", accessToken] });
      queryClient.invalidateQueries({ queryKey: ["unreadChannel", accessToken] });

      // DM channel không thuộc workspace nào → bỏ qua.
      if (data.workspaceId) {
        queryClient.invalidateQueries({ queryKey: ["workspace", data.workspaceId] });
        queryClient.invalidateQueries({ queryKey: ["workspace-categories", data.workspaceId] });
        invalidateWorkspaceTree(data.workspaceId);
      }

      invalidateChannelRequest(data.id);

      if (data.id === channelId) {
        updateChannelMeta(data.name, data.isPrivate);
      }

      // Đổi thông tin / đổi riêng tư kênh → toast + refresh chuông.
      // Bỏ qua nếu chính mình là người thực hiện (đã tự thấy thay đổi trên UI).
      const isOwnAction = !!data.actorId && data.actorId === currentUserId;

      if (!isOwnAction && data.action === "privacy_updated") {
        notification.warning({
          message: `${data.name ?? "Kênh chat"} đã ${data.isPrivate ? "chuyển sang riêng tư" : "chuyển sang công khai"}`,
          description: "Quyền hiển thị của kênh này vừa thay đổi",
          placement: "topRight",
          duration: 4,
        });

        invalidateNotification();
      } else if (!isOwnAction && data.action === "info_updated") {
        const fieldLabels: Record<string, string> = {
          name: "tên",
          description: "mô tả",
          categoryId: "nhóm kênh",
        };
        const fields = (data.changedFields ?? [])
          .map((field) => fieldLabels[field])
          .filter(Boolean)
          .join(", ");

        notification.info({
          message: `${data.name ? `Kênh ${data.name}` : "Kênh chat"} đã được cập nhật`,
          description: fields ? `Thay đổi ${fields} vừa được cập nhật` : "Thông tin kênh vừa được cập nhật",
          placement: "topRight",
          duration: 4,
        });

        invalidateNotification();
      }
    };

    /**
     * 10. `channel_member_role_updated` — gán/gỡ quyền admin.
     *
     *     Payload giống `channel_updated` nhưng `role` là role MỚI của chính user nhận.
     *     → invalidate `channelDetail` để danh sách member + badge "Quản trị viên" cập nhật,
     *       và update `channelRole` trong store để UI gate quyền (gán admin, mời, xóa) chạy đúng.
     */
    const handleChannelMemberRoleUpdated = (data: ChannelUpdatedPayload) => {
      queryClient.invalidateQueries({ queryKey: ["channelDetail", data.id, accessToken] });
      queryClient.invalidateQueries({ queryKey: ["infoChannel", data.id] });

      // DM channel không thuộc workspace nào → bỏ qua.
      if (data.workspaceId) {
        queryClient.invalidateQueries({ queryKey: ["workspace", data.workspaceId] });
        // Badge role của thành viên trong tree → phải refresh.
        invalidateWorkspaceTree(data.workspaceId);
      }

      invalidateChannelRequest(data.id);

      if (data.id === channelId) {
        updateChannelMeta(data.name, data.isPrivate);
        updateChannelRole(data.role);
      }
    };

    /**
     * 11. `channel_role_updated` — Owner cấp / gỡ quyền ADMIN cho thành viên.
     *
     *     Server emit cho ĐÚNG người bị đổi quyền qua room `user:{id}`.
     *     Payload: `{ channelId, channelName, workspaceId, role, action, actorId, actorName }`
     *     - toast → user cần biết ngay vì quyền của chính mình vừa đổi
     *     - `notificationList` → refresh chuông (dòng noti mới vừa được tạo ở server)
     *     - `ChannelRequestList` / `friendInviteChannel` / `linkInviteChannel`
     *       → quyền mời & duyệt request phụ thuộc `channelRole` → phải refresh
     */
    const handleChannelRoleUpdated = (data: ChannelRoleUpdatedPayload) => {
      const isGranted = data.action === "granted";

      notification[isGranted ? "success" : "warning"]({
        message: isGranted
          ? `Bạn được cấp quyền quản trị ${data.channelName ?? "kênh chat"}`
          : `Bạn bị gỡ quyền quản trị ${data.channelName ?? "kênh chat"}`,
        description: `${data.actorName} đã ${isGranted ? "cấp cho bạn" : "gỡ quyền của bạn"} ở ${data.channelName ?? "kênh chat"}`,
        placement: "topRight",
        duration: 4,
      });

      invalidateNotification();
      invalidateChannelRequest(data.channelId);
      invalidateWorkspaceTree(data.workspaceId);
      queryClient.invalidateQueries({ queryKey: ["channelDetail", data.channelId, accessToken] });
      queryClient.invalidateQueries({ queryKey: ["unreadChannel", accessToken] });
    };

    /**
     * 12. `workspace_updated` — owner workspace cập nhật thông tin workspace     *     (tên / mô tả / avatar / chính sách tạo kênh).
     *
     *     Server emit cho từng user ONLINE của workspace qua room `user:{id}` → listener global.
     *     Payload: `{ workspaceId, policy?, avatar?, name?, description? }`.
     *     - `workspace`     → `SidebarWorkSpace` đọc `data.channelCreationPolicy` để bật/tắt nút "+ tạo kênh"
     *     - `workspaceList` → danh sách workspace ở `ListMenu` (avatar, tên)
     *     - `notificationList` → refresh chuông (dòng noti mới server vừa tạo)
     */
    const handleWorkspaceUpdated = (data: WorkspaceUpdatedPayload) => {
      queryClient.invalidateQueries({ queryKey: ["workspace", data.workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["workspaceList", accessToken] });
      queryClient.invalidateQueries({ queryKey: ["workspace-categories", data.workspaceId] });

      // Đổi chính sách tạo kênh → toast + refresh chuông.
      // `policy` chỉ có mặt khi policy THỰC SỰ đổi → đổi avatar/tên không toast.
      if (data.policy) {
        const policyLabel =
          data.policy === ChannelCreationPolicy.OWNER_ONLY ? "chỉ người tạo kênh" : "tất cả thành viên";

        notification.info({
          message: "Chính sách tạo kênh đã thay đổi",
          description: `Workspace hiện chỉ cho phép ${policyLabel} tạo kênh mới`,
          placement: "topRight",
          duration: 4,
        });

        invalidateNotification();
      }
    };

    /**
     * 13. `workspace_categories_updated` — owner tạo / đổi tên / xoá chủ đề (category).
     *
     *     Server emit cho **OWNER workspace** → đồng bộ các TAB / THIẾT BỊ khác
     *     của chính owner (tab đang mở "Tổng thành viên", modal "Thêm kênh chat").
     *
     *     Payload: `{ workspaceId }` → invalidate 3 cache:
     *     - `["workspace", id]` → sidebar (tên workspace + danh sách chủ đề)
     *     - `["workspace-categories", id]` → danh sách chủ đề trong modal "Thêm kênh chat"
     *     - `["workspaceMembersTree", id]` → cây "Tổng thành viên"
     *
     *     Không toast: hành động nội bộ của owner, không liên quan quyền của ai khác.
     */
    const handleWorkspaceCategoriesUpdated = (data: WorkspaceCategoriesUpdatedPayload) => {
      queryClient.invalidateQueries({ queryKey: ["workspace", data.workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["workspace-categories", data.workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["workspaceMembersTree", data.workspaceId] });
    };

    /**
     * 14. `channel_created` — có kênh mới trong workspace.
     *
     *     Server emit cho **người tạo kênh** + **OWNER(s) workspace**:
     *     - Người tạo → sidebar (`GET /workspaces/:id` chỉ trả channel mà user là
     *       member ACTIVE) → phải refresh `["workspace"]`.
     *     - Owner workspace → cây "Tổng thành viên" hiện toàn bộ channel của
     *       workspace → phải refresh `["workspaceMembersTree"]`.
     *
     *     KHÔNG invalidate `["workspace-categories"]`: API đó chỉ trả danh sách
     *     chủ đề, không có channels → tạo kênh không ảnh hưởng.
     */
    const handleChannelCreated = (data: ChannelCreatedPayload) => {
      queryClient.invalidateQueries({ queryKey: ["workspace", data.workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["workspaceMembersTree", data.workspaceId] });
    };

    /**
     * 15. `workspace_created` — owner vừa tạo workspace thành công ở tab/thiết bị khác.
     *
     *     Server emit cho chính owner → invalidate danh sách workspace ở sidebar.
     */
    const handleWorkspaceCreated = () => {
      queryClient.invalidateQueries({ queryKey: ["workspaceList", accessToken] });
      queryClient.invalidateQueries({ queryKey: ["unreadChannel", accessToken] });
    };

    /**
     * 20. `workspace_closed` — owner vừa đóng workspace (soft delete).
     *
     *     Server emit cho mọi member ACTIVE đang online.
     *     - Đang mở workspace đó → reset store; `Workspace.tsx` refetch ra 404.
     *     - Invalidate danh sách workspace + unread để sidebar cập nhật.
     *     - Toast cho người KHÔNG phải actor (owner tự thấy toast từ mutation).
     */
    const handleWorkspaceClosed = (data: WorkspaceClosedPayload) => {
      if (data.workspaceId === useChannelStore.getState().workSpaceId) {
        useChannelStore.getState().reset();
      }

      queryClient.invalidateQueries({ queryKey: ["workspaceList", accessToken] });
      queryClient.invalidateQueries({ queryKey: ["workspace", data.workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["unreadChannel", accessToken] });
      queryClient.invalidateQueries({ queryKey: ["mutual"] });

      if (data.closedById !== currentUserId) {
        notification.warning({
          message: `Workspace "${data.workspaceName ?? "không tên"}" đã bị đóng`,
          description: `${data.closedByName} đã đóng workspace`,
          placement: "topRight",
          duration: 5,
        });
      }
    };

    /**
     * Dọn state chung khi user mất quyền truy cập kênh (bị kick / tự rời / kênh bị đóng).
     *
     * - Đang mở đúng kênh đó → reset store để `Workspace.tsx` tự chọn kênh còn lại.
     * - Invalidate kênh + workspace + unread để sidebar/header cập nhật.
     *
     * `resetStore` tách riêng vì `channel_member_removed` chỉ cần refresh member list,
     * không đụng tới store của người dùng.
     */
    const invalidateAfterChannelAccessLost = (
      channelId: string,
      workspaceId: string | null,
      options: { resetStore?: boolean } = {},
    ) => {
      if (options.resetStore && channelId === useChannelStore.getState().channelId) {
        useChannelStore.getState().reset();
      }

      queryClient.invalidateQueries({ queryKey: ["channelDetail", channelId, accessToken] });
      queryClient.invalidateQueries({ queryKey: ["infoChannel", channelId] });
      queryClient.invalidateQueries({ queryKey: ["workspaceList", accessToken] });
      queryClient.invalidateQueries({ queryKey: ["unreadChannel", accessToken] });
      queryClient.invalidateQueries({ queryKey: ["mutual"] });
      queryClient.invalidateQueries({ queryKey: ["forwardTargets"] });
      if (workspaceId) {
        queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] });
        queryClient.invalidateQueries({ queryKey: ["workspace-categories", workspaceId] });
        queryClient.invalidateQueries({ queryKey: ["workspaceMembersTree", workspaceId] });
      }
      invalidateChannelRequest(channelId);
    };

    /**
     * 16. `channel_member_kicked` — gửi RIÊNG người bị kick qua room `user:{id}`.
     *
     * - Toast báo bị xóa khỏi kênh.
     * - Nếu đang mở đúng kênh đó → reset store + đọc lại workspace:
     *   còn kênh khác thì `Workspace.tsx` tự chọn kênh còn lại (nhờ invalidate),
     *   hết kênh thì rời route vì `WorkspaceMember` cũng đã về LEFT.
     */
    const handleChannelMemberKicked = async (data: ChannelMemberKickedPayload) => {
      notification.error({
        message: `Bạn đã bị xóa khỏi kênh ${data.channelName ?? "kênh chat"}`,
        description: `${data.kickedByName} đã xóa bạn khỏi kênh`,
        placement: "topRight",
        duration: 4,
      });

      invalidateAfterChannelAccessLost(data.channelId, data.workspaceId, { resetStore: true });
      invalidateNotification();
    };

    /**
     * 17. `channel_member_removed` — gửi các member CÒN LẠI (payload giống `channel_updated`).
     * Chỉ cần refresh danh sách thành viên + cây thành viên, không toast.
     */
    const handleChannelMemberRemoved = (data: ChannelMemberRemovedPayload) => {
      invalidateAfterChannelAccessLost(data.id, data.workspaceId);
    };

    /**
     * 18. `channel_member_left` — gửi chính người vừa rời kênh (tab / thiết bị khác).
     * Không toast, chỉ dọn state giống nhánh "bị kick".
     */
    const handleChannelMemberLeft = (data: ChannelMemberLeftPayload) => {
      invalidateAfterChannelAccessLost(data.channelId, data.workspaceId, { resetStore: true });
    };

    /**
     * 19. `channel_deleted` — kênh bị OWNER đóng (soft delete).
     * Đang mở kênh đó → reset store; luôn invalidate workspace list + unread.
     */
    const handleChannelDeleted = (data: ChannelDeletedPayload) => {
      invalidateAfterChannelAccessLost(data.channelId, data.workspaceId, { resetStore: true });
    };

    /**
     * `channel_link_updated` — link mời của kênh vừa được tạo mới hoặc thu hồi.
     *
     * Server emit cho mọi member ACTIVE qua room `user:{id}` (không phải room channel)
     * vì user có thể đang mở `ChannelSettingsModal` / `ChannelMemberModal`.
     * Không toast (link cũ chỉ đơn giản là hết dùng được) → chỉ invalidate cache.
     *
     * `invite` (trang `/invite/:code`): người đang treo trang đó phải tự refetch để
     * nhận 404 khi link bị thu hồi / kênh chuyển private (payload không có token nên
     * invalidate theo prefix, giống `invalidateInvite`).
     */
    const handleChannelLinkUpdated = (data: ChannelLinkUpdatedPayload) => {
      queryClient.invalidateQueries({ queryKey: ["linkInviteChannel", data.channelId] });
      invalidateInvite();
    };

    /**
     * `channel_cleared` - user "xóa cuộc trò chuyện" ở tab / thiết bị khác.
     *
     * Chỉ gửi cho CHÍNH user đó (room `user:{id}`), nên không cần check actor.
     * - store conversation: mốc xóa → `useScrollMessage` đang mở channel lọc tin cũ.
     * - `messageChannel` + `friendsChannels`: refetch list tin + preview sidebar.
     * - unread: badge về 0 ngay (server cũng đã set lastRead).
     * Không toast: tab thao tác đã toast, tab khác chỉ cần đồng bộ im lặng.
     */
    const handleChannelCleared = (data: ChannelClearedPayload) => {
      useConversationStore.getState().markChannelCleared(data.channelId, data.clearedUpToMessageId);
      useUnreadStore.getState().clearChannelUnread(data.channelId, data.clearedUpToMessageId);
      usePreviewStore.getState().clearPreview(data.channelId);

      queryClient.invalidateQueries({ queryKey: ["messageChannel", data.channelId] });
      queryClient.invalidateQueries({ queryKey: ["friendsChannels"] });
      queryClient.invalidateQueries({ queryKey: ["pinnedMessages", data.channelId] });
      queryClient.invalidateQueries({ queryKey: ["attachmentsChannel", data.channelId] });
      queryClient.invalidateQueries({ queryKey: ["searchMessages", data.channelId] });
    };

    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_INVITED, handleChannelInvited);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_INVITE_REVOKED, handleChannelInviteRevoked);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_REQUEST_SENT, handleChannelRequestSent);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_REQUEST_CANCELLED, handleChannelRequestCancelled);

    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_INVITE_RESOLVED, handleChannelInviteResolved);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_REQUEST_RESOLVED, handleChannelRequestResolved);

    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_INVITE_WITHDRAWN, handleChannelInviteWithdrawn);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_REQUEST_WITHDRAWN, handleChannelRequestWithdrawn);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_MEMBER_KICKED, handleChannelMemberKicked);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_MEMBER_REMOVED, handleChannelMemberRemoved);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_MEMBER_LEFT, handleChannelMemberLeft);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_DELETED, handleChannelDeleted);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_LINK_UPDATED, handleChannelLinkUpdated);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_CLEARED, handleChannelCleared);

    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_UPDATED, handleChannelUpdated);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_MEMBER_ROLE_UPDATED, handleChannelMemberRoleUpdated);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_ROLE_UPDATED, handleChannelRoleUpdated);
    socket.on(SOCKET_LISTEN_EVENT.WORKSPACE_UPDATED, handleWorkspaceUpdated);
    socket.on(SOCKET_LISTEN_EVENT.WORKSPACE_CATEGORIES_UPDATED, handleWorkspaceCategoriesUpdated);
    socket.on(SOCKET_LISTEN_EVENT.WORKSPACE_CREATED, handleWorkspaceCreated);
    socket.on(SOCKET_LISTEN_EVENT.WORKSPACE_CLOSED, handleWorkspaceClosed);
    socket.on(SOCKET_LISTEN_EVENT.CHANNEL_CREATED, handleChannelCreated);

    return () => {
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_INVITED, handleChannelInvited);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_INVITE_REVOKED, handleChannelInviteRevoked);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_REQUEST_SENT, handleChannelRequestSent);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_REQUEST_CANCELLED, handleChannelRequestCancelled);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_INVITE_RESOLVED, handleChannelInviteResolved);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_REQUEST_RESOLVED, handleChannelRequestResolved);

      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_INVITE_WITHDRAWN, handleChannelInviteWithdrawn);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_REQUEST_WITHDRAWN, handleChannelRequestWithdrawn);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_MEMBER_KICKED, handleChannelMemberKicked);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_MEMBER_REMOVED, handleChannelMemberRemoved);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_MEMBER_LEFT, handleChannelMemberLeft);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_DELETED, handleChannelDeleted);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_LINK_UPDATED, handleChannelLinkUpdated);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_CLEARED, handleChannelCleared);

      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_UPDATED, handleChannelUpdated);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_MEMBER_ROLE_UPDATED, handleChannelMemberRoleUpdated);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_ROLE_UPDATED, handleChannelRoleUpdated);
      socket.off(SOCKET_LISTEN_EVENT.WORKSPACE_UPDATED, handleWorkspaceUpdated);
      socket.off(SOCKET_LISTEN_EVENT.WORKSPACE_CATEGORIES_UPDATED, handleWorkspaceCategoriesUpdated);
      socket.off(SOCKET_LISTEN_EVENT.WORKSPACE_CREATED, handleWorkspaceCreated);
      socket.off(SOCKET_LISTEN_EVENT.WORKSPACE_CLOSED, handleWorkspaceClosed);
      socket.off(SOCKET_LISTEN_EVENT.CHANNEL_CREATED, handleChannelCreated);
    };
  }, [socket, accessToken, currentUserId, notification, queryClient, channelId]);
}
