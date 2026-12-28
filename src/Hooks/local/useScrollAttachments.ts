/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/set-state-in-effect */
import { useQuery } from "react-query";
import { useCallback, useEffect, useState } from "react";
import type { Pagination, QueryBase } from "../../types/query.type";
import { PAGE } from "../../constants/config";
import { channelApi } from "../../apis/channel.api";
import { AttachmentType, type Attachment } from "../../types/attachment.type";
import { useUserStore } from "../../store/userStore";
import { useChannelStore } from "../../store/channelStore";

const ATTACHMENT_LIMIT = 9;

export default function useScrollAttachments() {
  const channelId = useChannelStore((app) => app.channelId);
  const token = useUserStore((app) => app.accessToken);

  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [query, setQuery] = useState<QueryBase>({
    limit: ATTACHMENT_LIMIT,
    page: PAGE,
    type: AttachmentType.IMAGE,
  });
  const [pagination, setPagination] = useState<Pagination>({
    page: PAGE,
    totalPages: 0,
  });

  useEffect(() => {
    setAttachments([]);
    setQuery({ limit: ATTACHMENT_LIMIT, page: PAGE, type: AttachmentType.IMAGE });
    setPagination({ page: PAGE, totalPages: 0 });
  }, [channelId]);

  const {
    data: dataAttachments,
    isFetching,
    dataUpdatedAt,
  } = useQuery({
    queryKey: ["attachmentsChannel", channelId, query, token],
    queryFn: () => channelApi.getAttachmentsChannel(channelId as string, query),
    enabled: Boolean(channelId),
    staleTime: 60 * 1000, // 1 minute
    keepPreviousData: true,
  });

  const attachmentsData = (dataAttachments?.data?.data?.attachments || []) as Attachment[];
  const page = dataAttachments?.data?.data?.page as number;
  const totalPages = dataAttachments?.data?.data?.total_page as number;

  const hasMore = pagination.page < pagination.totalPages;

  useEffect(() => {
    if (!dataAttachments) return;
    if (page === PAGE) setAttachments(attachmentsData);
    else
      setAttachments((prev) => {
        const existingIds = new Set(prev.map((item) => item.id));
        return [...prev, ...attachmentsData.filter((item) => !existingIds.has(item.id))];
      });
    setPagination({ page, totalPages });
  }, [dataAttachments, dataUpdatedAt, page, totalPages]);

  const fetchMore = useCallback(() => {
    setQuery((prev) => ({
      ...prev,
      page: prev.page + 1,
    }));
  }, []);

  const addLocalAttachments = useCallback((newAttachments: Attachment[]) => {
    setAttachments((prev) => [...prev, ...newAttachments]);
  }, []);

  return {
    query,
    setQuery,
    pagination,
    setPagination,
    attachments,
    setAttachments,
    hasMore,
    fetchMore,
    isFetchingMore: isFetching,
    addLocalAttachments,
  };
}
