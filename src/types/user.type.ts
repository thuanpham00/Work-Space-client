import type { Dayjs } from "dayjs";
import type { WorkspaceMemberStatus } from "./workspace.type";

export enum GenderType {
  MALE = "MALE",
  FEMALE = "FEMALE",
  OTHER = "OTHER",
}

export enum WorkMode {
  ONLINE = "ONLINE",
  OFFLINE = "OFFLINE",
  BUSY = "BUSY",
}

export enum WorkspaceInvitePolicy {
  EVERYONE = "EVERYONE",
  FRIENDS_ONLY = "FRIENDS_ONLY",
}

export const genderTranslate = {
  [GenderType.MALE]: "Nam",
  [GenderType.FEMALE]: "Nữ",
  [GenderType.OTHER]: "Khác",
};

export enum StatusRequest {
  ONLINE = "ONLINE",
  ACCEPTED = "ACCEPTED",
  REQUESTED = "REQUEST_SENT",
  RECEIVED = "REQUEST_RECEIVED",
}

/**
 * Quan hệ giữa user hiện tại và user đang xem (mirror `UserRelation` bên server).
 *
 * - `BLOCKED_BY_ME`: mình đã chặn họ → hiện "Bỏ chặn".
 * - `BLOCKED_ME`: họ chặn mình → UI trung tính, không nói lý do.
 * Block được ưu tiên hơn FRIEND/REQUEST_PENDING vì nó là lớp phủ độc lập.
 */
export enum UserRelation {
  SELF = "SELF",
  FRIEND = "FRIEND",
  BLOCKED_BY_ME = "BLOCKED_BY_ME",
  BLOCKED_ME = "BLOCKED_ME",
  REQUEST_PENDING = "REQUEST_PENDING",
  STRANGER = "STRANGER",
}

export type UserType = {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatar: string;
  fullName: string;
  bio: string;
  phone: string;
  dateOfBirth: string | Dayjs;
  createdAt: string;
  updatedAt: string;
  gender: GenderType;
  type?: string;
  friendStatus?: StatusRequest;
  nickname?: string;
};

export type ListUserParamsType = {
  page: number;
  limit: number;
  search: string;
};

export type PrivacySettings = {
  showEmail: boolean;
  showPhone: boolean;
  showBirthday: boolean;
  showGender: boolean;
};

export type Setting = {
  showEmail: boolean;
  showPhone: boolean;
  showDateOfBirth: boolean;
  showGender: boolean;
  workMode: WorkMode;
  workspaceInvitePolicy: WorkspaceInvitePolicy;
};

export type UpdateSettingsBodyType = {
  showEmail: boolean;
  showPhone: boolean;
  showDateOfBirth: boolean;
  showGender: boolean;
  workMode: WorkMode;
  workspaceInvitePolicy: WorkspaceInvitePolicy;
};

export type UserBasic = {
  id: string;
  username: string;
  avatar: string;
  fullName: string;
  status: WorkspaceMemberStatus | null;
};

/** Item bạn chung (GET /users/:userId/mutual). */
export interface MutualUserItem {
  id: string;
  username: string | null;
  displayName: string | null;
  fullName: string | null;
  avatar: string | null;
}

/** Item workspace chung (GET /users/:userId/mutual). */
export interface MutualWorkspaceItem {
  id: string;
  name: string | null;
  avatar: string | null;
}

/** Response của 1 API duy nhất cho cả 2 tab "Bạn chung" / "Máy chủ chung". */
export interface MutualResponse {
  friends: MutualUserItem[];
  workspaces: MutualWorkspaceItem[];
  totalFriends: number;
  totalWorkspaces: number;
}
