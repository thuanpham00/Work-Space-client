/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from "react";
import { LIMIT, PAGE } from "../../constants/config";
import type { Pagination, QueryBase } from "../../types/query.type";
import type { Message } from "../../types/message.type";
import { useQuery } from "react-query";
import { useChannelStore } from "../../store/channelStore";
import { useUserStore } from "../../store/userStore";
import { channelApi } from "../../apis/channel.api";

export default function useScrollMessage() {
  const channelId = useChannelStore((app) => app.channelId);
  const token = useUserStore((app) => app.accessToken);

  const [messages, setMessages] = useState<Message[]>([]);
  const [query, setQuery] = useState<QueryBase>({
    limit: LIMIT,
    page: PAGE,
  });
  const [pagination, setPagination] = useState<Pagination>({
    page: PAGE,
    totalPages: 0,
  });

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
    if (page === PAGE) setMessages(conversationListData);
    else
      setMessages((prev) => {
        const messageCurrentIds = new Set(prev.map((msg) => msg.id));
        const newMessages = conversationListData.filter((msg) => !messageCurrentIds.has(msg.id));
        return [...prev, ...newMessages];
      });
    setPagination({ page, totalPages });
  }, [conversationListData, page, totalPages]);

  const fetchConversationDataMore = () => {
    if (pagination.page < pagination.totalPages) {
      setQuery({
        page: pagination.page + 1,
        limit: LIMIT,
      });
    }
  };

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
