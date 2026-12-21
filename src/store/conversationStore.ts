import { create } from "zustand";

type ConversationStoreType = {
  clearedUpToByChannelId: Map<string, string | null>;
  markChannelCleared: (channelId: string, clearedUpToMessageId: string | null) => void;
};

export const useConversationStore = create<ConversationStoreType>((set) => ({
  clearedUpToByChannelId: new Map<string, string | null>(),

  markChannelCleared: (channelId: string, clearedUpToMessageId: string | null) => {
    set((state) => {
      const next = new Map(state.clearedUpToByChannelId);
      next.set(channelId, clearedUpToMessageId);
      return { clearedUpToByChannelId: next };
    });
  },
}));
