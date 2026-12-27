import { create } from "zustand";
import { persist } from "zustand/middleware";
import { WorkspaceMemberRole } from "../types/workspace.type";
import { ChannelMemberRole } from "../types/channel.type";

export const modeListFriend = {
  list: "list",
  chat: "chat",
} as const;

export type ModeListFriend = (typeof modeListFriend)[keyof typeof modeListFriend];

type AppStoreType = {
  modeListFriend: ModeListFriend;
  channelId: string;
  channelName: string;
  channelRole: ChannelMemberRole | null;
  workSpaceId: string;
  workSpaceRole: WorkspaceMemberRole | null;
  draftTargetUserId: string;
  isPrivate: boolean;

  chooseChannelFriend: (channelId: string, channelName: string, mode: ModeListFriend, draftTargetUserId?: string) => void;
  chooseChannelWorkspace: (
    workSpaceId: string,
    channelId: string,
    channelName: string,
    workSpaceRole: WorkspaceMemberRole,
    channelRole: ChannelMemberRole,
    isPrivate: boolean,
  ) => void;

  updateChannelMeta: (channelName: string, isPrivate: boolean) => void;
  updateChannelRole: (channelRole: ChannelMemberRole) => void;
  reset: () => void;
};

export const useChannelStore = create<AppStoreType>()(
  persist(
    (set) => ({
      modeListFriend: modeListFriend.list,
      channelId: "",
      channelName: "",
      draftTargetUserId: "",
      channelRole: null,
      workSpaceId: "",
      workSpaceRole: null,
      isPrivate: false,

      chooseChannelFriend: (channelId, channelName, mode, draftTargetUserId = "") => {
        set({
          modeListFriend: mode,
          channelId,
          channelName,
          draftTargetUserId,
          channelRole: ChannelMemberRole.MEMBER,
          workSpaceId: "",
          workSpaceRole: null,
          isPrivate: false,
        });
      },

      chooseChannelWorkspace: (
        workSpaceId,
        channelId,
        channelName,
        workSpaceRole,
        channelRole,
        isPrivate,
      ) => {
        set({
          modeListFriend: modeListFriend.list,
          channelId,
          channelName,
          channelRole,
          workSpaceId,
          workSpaceRole,
          isPrivate,
        });
      },

      updateChannelMeta: (channelName, isPrivate) => {
        set({
          channelName,
          isPrivate,
        });
      },

      updateChannelRole: (channelRole) => {
        set({
          channelRole,
        });
      },

      reset: () => {
        set({
          channelId: "",
          channelName: "",
          draftTargetUserId: "",
          workSpaceId: "",
          modeListFriend: modeListFriend.list,
          workSpaceRole: null,
          channelRole: null,
          isPrivate: false,
        });
      },
    }),
    {
      name: "channel-storage",
      // Draft DM (chưa có channel) chỉ có nghĩa trong phiên hiện tại, không persist qua F5.
      partialize: (state) => ({
        modeListFriend: state.modeListFriend,
        channelId: state.channelId,
        channelName: state.channelName,
        workSpaceId: state.workSpaceId,
        workSpaceRole: state.workSpaceRole,
        channelRole: state.channelRole,
        isPrivate: state.isPrivate,
      }),
      // State cũ trong localStorage không có draftTargetUserId → ép "" sau hydrate.
      merge: (persisted, current) => ({
        ...current,
        ...(persisted as Partial<AppStoreType>),
        draftTargetUserId: "",
      }),
    },
  ),
);
