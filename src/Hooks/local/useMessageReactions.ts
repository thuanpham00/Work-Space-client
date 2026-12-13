import { useCallback, useEffect, useRef } from "react";
import type { Message, MessageReaction } from "../../types/message.type";
import type { EmojiType } from "../../types/emoji.type";
import { useChannelStore } from "../../store/channelStore";
import { useUserStore } from "../../store/userStore";
import { channelApi } from "../../apis/channel.api";

/** Thời gian gom nhiều lần bấm thành 1 lần gọi API (ms). */
const REACTION_FLUSH_DELAY_MS = 400;

type PendingAction = "add" | "remove";

interface PendingReaction {
  messageId: string;
  unified: string;
  shortcode: string;
  action: PendingAction;
}

/**
 * Thả / gỡ cảm xúc kèm optimistic update + debounce.
 *
 * Vì sao gom ở client:
 * - Bấm liên tục nhiều tin sẽ tạo nhiều request nếu gọi ngay từng lần.
 * - Chỉ giữ TRẠNG THÁI CUỐI của mỗi `(messageId, emoji)` → thả rồi gỡ trong
 *   cùng 1 window không gửi 2 request ngược nhau.
 *
 * Nguồn state duy nhất là `messages` (không tách map riêng) → API messages,
 * socket và optimistic đều ghi vào cùng 1 chỗ, không sợ lệch.
 */
export default function useMessageReactions({
  messages,
  setMessages,
}: {
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
}) {
  const channelId = useChannelStore((state) => state.channelId);
  const currentUser = useUserStore((state) => state.user);
  const userId = currentUser?.id;

  /** Bản rút gọn để optimistic thêm/bớt mình trong danh sách người đã thả. */
  const meBrief = {
    id: userId ?? "",
    fullName: currentUser?.fullName ?? null,
    username: currentUser?.username ?? null,
    avatar: currentUser?.avatar ?? null,
  };

  /** Bản mirror mới nhất của messages để đọc đồng bộ ngay trong handler click. */
  const messagesRef = useRef(messages);
  const pendingRef = useRef(new Map<string, PendingReaction>());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const applyReactions = useCallback(
    (messageId: string, next: MessageReaction[]) => {
      const update = (prev: Message[]) =>
        prev.map((msg) => (msg.id === messageId ? { ...msg, reactions: next } : msg));

      messagesRef.current = update(messagesRef.current);
      setMessages(update);
    },
    [setMessages],
  );

  const flush = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const pending = [...pendingRef.current.values()];
    pendingRef.current.clear();
    if (pending.length === 0 || !channelId) return;

    // Gửi TUẦN TỰ: nhiều op trên cùng 1 tin mà chạy song song thì response
    // có thể về lệch thứ tự và ghi đè state mới bằng state cũ.
    for (const op of pending) {
      try {
        const response =
          op.action === "add"
            ? await channelApi.addReaction(channelId, op.messageId, op.unified, op.shortcode)
            : await channelApi.removeReaction(channelId, op.messageId, op.unified);

        // Trong lúc chờ, user có thể đã bấm tiếp trên cùng tin → op mới hơn
        // đang pending thì KHÔNG ghi đè bằng response cũ.
        const hasNewer = [...pendingRef.current.values()].some((item) => item.messageId === op.messageId);
        if (hasNewer) continue;

        applyReactions(op.messageId, response.data.data.reactions);
      } catch {
        // Request lỗi → server là chân lý, refetch lại tin nhắn đó sẽ đồng bộ.
        // (Hook chỉ optimistic, không giữ state riêng để rollback.)
      }
    }
  }, [applyReactions, channelId]);

  const scheduleFlush = useCallback(() => {
    if (timerRef.current) return;
    timerRef.current = setTimeout(() => {
      void flush();
    }, REACTION_FLUSH_DELAY_MS);
  }, [flush]);

  /**
   * Thả / gỡ cảm xúc.
   *
   * Optimistic: đọc `messagesRef` để biết đã thả chưa → cộng/trừ ngay,
   * đồng thời ghi op tương ứng vào pending để flush sau.
   */
  const react = useCallback(
    (messageId: string, emoji: EmojiType) => {
      const message = messagesRef.current.find((msg) => msg.id === messageId);
      const list = message?.reactions ?? [];
      const existing = list.find((item) => item.unified === emoji.unified);
      const action: PendingAction = existing?.reactedByMe ? "remove" : "add";
      const key = `${messageId}:${emoji.unified}`;

      // Bấm 2 lần liên tiếp → op sau đảo ngược op trước.
      pendingRef.current.set(key, {
        messageId,
        unified: emoji.unified,
        shortcode: emoji.shortcode,
        action,
      });

      let next: MessageReaction[];
      if (action === "remove" && existing) {
        next = list
          .map((item) =>
            item.unified === emoji.unified
              ? {
                  ...item,
                  count: item.count - 1,
                  reactedByMe: false,
                  userIds: userId ? item.userIds.filter((id) => id !== userId) : item.userIds,
                  users: userId ? item.users.filter((user) => user.id !== userId) : item.users,
                }
              : item,
          )
          .filter((item) => item.count > 0);
      } else if (existing) {
        next = list.map((item) =>
          item.unified === emoji.unified
            ? {
                ...item,
                count: item.count + 1,
                reactedByMe: true,
                userIds: userId ? [...item.userIds, userId] : item.userIds,
                users: userId ? [...item.users, meBrief] : item.users,
              }
            : item,
        );
      } else {
        next = [
          ...list,
          {
            emoji: emoji.emoji,
            unified: emoji.unified,
            shortcode: emoji.shortcode,
            count: 1,
            userIds: userId ? [userId] : [],
            users: userId ? [meBrief] : [],
            reactedByMe: true,
          },
        ];
      }

      applyReactions(messageId, next);
      scheduleFlush();
    },
    // `meBrief` dựng lại mỗi render → phụ thuộc theo từng field để không đổi identity liên tục.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [applyReactions, scheduleFlush, userId],
  );

  // Đổi channel → bỏ mọi op đang chờ để không gửi nhầm sang channel mới.
  useEffect(() => {
    pendingRef.current.clear();
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, [channelId]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { react };
}
