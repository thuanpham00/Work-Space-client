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

  const { data: dataMessage } = useQuery({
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
    else setMessages((prev) => [...prev, ...conversationListData]);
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

  return { messages, setMessages, pagination, fetchConversationDataMore, scrollToBottom };
}
