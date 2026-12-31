/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useRef, useState } from "react";
import { useQuery } from "react-query";
import { channelApi } from "../../apis/channel.api";

const SEARCH_DEBOUNCE_MS = 400;

export function useSearchMessage(channelId: string, enabled = true) {
  const [keyword, setKeyword] = useState("");
  const [term, setTerm] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Đổi channel → xóa từ khóa & kết quả cũ, tránh lẫn sang channel khác.
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setKeyword("");
    setTerm("");
  }, [channelId]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleKeywordChange = (value: string) => {
    setKeyword(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    const trimmed = value.trim();
    timerRef.current = setTimeout(() => {
      setTerm(trimmed);
    }, SEARCH_DEBOUNCE_MS);
  };

  const query = useQuery({
    queryKey: ["searchMessages", channelId, term],
    queryFn: () => channelApi.searchMessages(channelId, term),
    enabled: enabled && Boolean(channelId) && Boolean(term),
    staleTime: 30_000,
    keepPreviousData: false,
  });

  return {
    keyword,
    setKeyword: handleKeywordChange,
    debouncedKeyword: term,
    results: query.data?.data.data.messages ?? [],
    isFetching: query.isFetching,
  };
}
