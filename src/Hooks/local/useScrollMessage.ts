/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from "react";
import { LIMIT, PAGE } from "../../constants/config";
import type { Pagination, QueryBase } from "../../types/query.type";
import type { Message } from "../../types/message.type";
import { useQuery } from "react-query";
import { useChannelStore } from "../../store/channelStore";
import { useUserStore } from "../../store/userStore";
import { channelApi } from "../../apis/channel.api";
import { useConversationStore } from "../../store/conversationStore";

export default function useScrollMessage() {
  const channelId = useChannelStore((app) => app.channelId);
  const token = useUserStore((app) => app.accessToken);
  // Mốc "đã xóa" của channel đang mở (từ chính tab này hoặc socket `channel_cleared` của tab khác).
  const clearedUpTo = useConversationStore((app) =>
    channelId ? (app.clearedUpToByChannelId.get(channelId) ?? null) : null,
  );
  const isCleared = useConversationStore((app) => (channelId ? app.clearedUpToByChannelId.has(channelId) : false));

  const [messages, setMessages] = useState<Message[]>([]);
  const [query, setQuery] = useState<QueryBase>({
    limit: LIMIT,
    page: PAGE,
  });
  const [pagination, setPagination] = useState<Pagination>({
    page: PAGE,
    totalPages: 0,
  });

  // Đổi channel → xóa sạch tin/query/page của channel cũ trước khi fetch channel mới,
  // tránh lẫn tin cũ vào khung chat trong lúc chờ API trả về (keepPreviousData).
  useEffect(() => {
    setMessages([]);
    setQuery({ limit: LIMIT, page: PAGE });
    setPagination({ page: PAGE, totalPages: 0 });
  }, [channelId]);

  const { data: dataMessage, isFetching: isFetchingMessages } = useQuery({
    queryKey: ["messageChannel", channelId, query, token],
    queryFn: () => channelApi.getMessagesChannel(channelId as string, query),
    enabled: Boolean(channelId) && Boolean(token),
    staleTime: 5 * 1000, // 5 seconds
    keepPreviousData: true,
  });

  const conversationListData = dataMessage?.data?.data?.messages as Message[];
  const page = dataMessage?.data?.data?.page as number;
  const totalPages = dataMessage?.data?.data?.total_page as number;

  useEffect(() => {
    if (!conversationListData) return;
    const incoming = conversationListData.filter((msg) => String(msg.channelId) === String(channelId));
    if (page === PAGE) setMessages(incoming);
    else
      setMessages((prev) => {
        const messageCurrentIds = new Set(prev.map((msg) => msg.id));
        const newMessages = incoming.filter((msg) => !messageCurrentIds.has(msg.id));
        return [...prev, ...newMessages];
      });
    setPagination({ page, totalPages });
  }, [conversationListData, page, totalPages, channelId]);

  const fetchConversationDataMore = () => {
    if (pagination.page < pagination.totalPages) {
      setQuery({
        page: pagination.page + 1,
        limit: LIMIT,
      });
    }
  };

  /**
   * Có mốc xóa mới cho channel đang mở.
   *
   * Chỉ LỌC danh sách, KHÔNG reset pagination/query:
   * - Server đã lọc mọi trang theo mốc → giữ pagination cũ vẫn đúng, load-more hoạt động.
   * - Reset `totalPages` về 0 sẽ làm `hasLoadedAllMessages` sai → HeadChat biến mất khi có
   *   tin mới qua socket, và `fetchConversationDataMore` không load thêm được trang cũ.
   * - Không `setMessages([])` trắng vì tin mới có thể vừa tới qua socket đúng lúc mutation
   *   đang chạy → lọc theo mốc `id <= clearedUpTo` (mốc null = lúc xóa channel rỗng).
   */
  useEffect(() => {
    if (!isCleared) return;

    if (clearedUpTo !== null) {
      setMessages((prev) => prev.filter((msg) => BigInt(msg.id) > BigInt(clearedUpTo))); // lọc những tin nhắn cũ hơn mốc đã xóa
    }
  }, [isCleared, clearedUpTo]);

  const scrollToBottom = () => {
    const scrollableDiv = document.getElementById("messagesScrollableDiv");
    if (scrollableDiv) {
      scrollableDiv.scrollTop = 0;
    }
  };

  /**
   * Scroll tới đúng 1 tin nhắn trong khung chat.
   *
   * Vùng chat dùng `flex-direction: column-reverse` (đáy là `scrollTop = 0`) nên
   * không thể tính bằng `offsetTop` — dùng `scrollIntoView` để browser tự tính
   * theo hướng scroll thực tế.
   */
  const scrollToMessage = (messageId: string, options?: ScrollIntoViewOptions) => {
    const target = document.querySelector<HTMLElement>(`[data-message-id="${messageId}"]`);
    if (!target) return false;

    target.scrollIntoView({
      behavior: "smooth",
      block: "center",
      ...options,
    });

    return true;
  };

  return {
    messages,
    setMessages,
    pagination,
    fetchConversationDataMore,
    scrollToBottom,
    scrollToMessage,
    isFetchingMessages,
  };
}
