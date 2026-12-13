import type { ChannelCreationPolicy } from "../../types/workspace.type";

export type FormCreateWorkspace = {
  name: string;
  description?: string;
  channelCreationPolicy: ChannelCreationPolicy;

  avatarFile?: File;
  avatarPreview?: string;

  channelName?: string;
  channelDescription?: string;
  channelType?: string;
  channelIsPrivate?: boolean;

  categoryName?: string;
};

export const DEFAULT_WORKSPACE_FORM: Partial<FormCreateWorkspace> = {
  channelCreationPolicy: "OWNER_ONLY" as ChannelCreationPolicy,
  channelIsPrivate: false,
  channelType: "TEXT",
};

export const QUICK_CATEGORY_TEMPLATE: Partial<FormCreateWorkspace> = {
  categoryName: "Chung",
};

export const QUICK_CHANNEL_TEMPLATE: Partial<FormCreateWorkspace> = {
  channelName: "general",
  channelDescription: "Kênh chung",
  channelType: "TEXT",
  channelIsPrivate: false,
};
