import type { CategoryChannel, CategoryChannelBody } from "../types/categoryChannel.type";
import type { Media } from "../types/media.type";
import type { SuccessResponse } from "../types/utils.type";
import type {
  CreateWorkspaceBodyType,
  UpdateWorkspaceBodyType,
  WorkspaceMembersTree,
  WorkspaceType,
} from "../types/workspace.type";
import Http from "../utils/http";

export const workspaceAPI = {
  getWorkspaces: () => {
    return Http.get<SuccessResponse<{ workspaces: WorkspaceType[]; total: number }>>("/workspaces");
  },

  create: (data: CreateWorkspaceBodyType) => {
    return Http.post<SuccessResponse<{ workspace: WorkspaceType }>>("/workspaces", data);
  },

  /**
   * Upload avatar TRƯỚC khi tạo workspace.
   * Response `url` được gửi lại trong body `POST /workspaces` (`avatar`).
   */
  uploadAvatarDraft: (file: FormData) => {
    return Http.post<SuccessResponse<Media>>("/workspaces/avatar", file, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },

  getWorkspaceById: (workspaceId: string) => {
    return Http.get<SuccessResponse<{ workspace: WorkspaceType }>>(
      `/workspaces/${workspaceId}`,
      { silentOnError: true },
    );
  },

  getWorkspaceMembersTree: (workspaceId: string) => {
    return Http.get<SuccessResponse<{ membersTree: WorkspaceMembersTree }>>(
      `/workspaces/${workspaceId}/members-tree`,
      { silentOnError: true },
    );
  },

  getCategoryById: (categoryId: string) => {
    return Http.get<SuccessResponse<{ categories: CategoryChannel }>>(`/workspaces/categories/${categoryId}`);
  },

  createCategory: (data: CategoryChannelBody) => {
    return Http.post<SuccessResponse<{ category: CategoryChannel }>>(`/workspaces/categories`, data);
  },

  updateCategory: (categoryId: string, data: CategoryChannelBody) => {
    return Http.put<SuccessResponse<{ category: CategoryChannel }>>(
      `/workspaces/categories/${categoryId}`,
      data,
    );
  },

  deleteCategory: (categoryId: string) => {
    return Http.delete<SuccessResponse<{ category: CategoryChannel }>>(
      `/workspaces/categories/${categoryId}`,
    );
  },

  updateWorkspace: (workspaceId: string, data: UpdateWorkspaceBodyType) => {
    return Http.patch<SuccessResponse<{ workspace: WorkspaceType }>>(`/workspaces/${workspaceId}`, data);
  },

  uploadAvatar: (workspaceId: string, file: FormData) => {
    return Http.post<SuccessResponse<Media>>(`/workspaces/${workspaceId}/upload`, file, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },

  /** Đóng workspace (soft delete) - chỉ OWNER workspace. */
  closeWorkspace: (workspaceId: string) => {
    return Http.delete<
      SuccessResponse<{
        workspaceId: string;
        workspaceName: string | null;
        deletedById: string;
        closedChannelIds: string[];
      }>
    >(`/workspaces/${workspaceId}`);
  },
};
