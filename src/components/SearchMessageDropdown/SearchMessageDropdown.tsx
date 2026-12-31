import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import type { Message } from "../../types/message.type";
import styles from "./SearchMessageDropdown.module.scss";

type SearchMessageDropdownProps = {
  keyword: string;
  onKeywordChange: (value: string) => void;
  debouncedKeyword: string;
  results: Message[];
  isFetching: boolean;
  onSelect: (messageId: string) => void;
};

function highlightText(text: string, keyword: string) {
  if (!keyword) return text;
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return parts.map((part, index) =>
    part.toLowerCase() === keyword.toLowerCase() ? (
      <mark key={index} className={styles.mark}>
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

function formatTime(iso: string) {
  const date = new Date(iso);
  return date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

export default function SearchMessageDropdown({
  keyword,
  onKeywordChange,
  debouncedKeyword,
  results,
  isFetching,
  onSelect,
}: SearchMessageDropdownProps) {
  const [open, setOpen] = useState(true);
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Ctrl+F / Cmd+F → focus ô tìm kiếm trong khung chat
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setOpen(true);
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    document.addEventListener("keydown", onGlobalKeyDown);
    return () => document.removeEventListener("keydown", onGlobalKeyDown);
  }, []);

  // Click outside → đóng dropdown
  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  // Reset dòng đang chọn ngay khi người dùng đổi từ khóa (không dùng effect).
  const currentKeyword = keyword.trim();
  const safeActiveIndex = activeIndex < results.length ? activeIndex : -1;

  const handleSelect = (messageId: string) => {
    setOpen(false);
    setActiveIndex(-1);
    onKeywordChange("");
    onSelect(messageId);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : -1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (results.length ? (prev <= 0 ? results.length - 1 : prev - 1) : -1));
      return;
    }
    if (e.key === "Enter" && safeActiveIndex >= 0 && results[safeActiveIndex]) {
      e.preventDefault();
      handleSelect(results[safeActiveIndex].id);
    }
  };

  const visible = currentKeyword && open;

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <div className={styles.searchWrapper}>
        <input
          ref={inputRef}
          type="text"
          placeholder="Tìm kiếm (Ctrl+F)"
          className={styles.searchInput}
          value={keyword}
          onChange={(e) => {
            onKeywordChange(e.target.value);
            setActiveIndex(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
        />
        {keyword ? (
          <button
            type="button"
            className={styles.clearBtn}
            aria-label="Xóa từ khóa"
            onClick={() => {
              onKeywordChange("");
              inputRef.current?.focus();
            }}
          >
            <X size={13} />
          </button>
        ) : (
          <Search className={styles.searchIcon} size={15} />
        )}
      </div>

      {visible && (
        <div className={styles.dropdown}>
          {isFetching || debouncedKeyword !== currentKeyword ? (
            <div className={styles.state}>Đang tìm...</div>
          ) : results.length === 0 ? (
            <div className={styles.state}>Không tìm thấy tin nhắn</div>
          ) : (
            <>
              <div className={styles.resultHeader}>
                Kết quả tìm kiếm <span>({results.length})</span>
              </div>
              <div className={styles.resultList}>
                {results.map((msg, index) => (
                  <button
                    type="button"
                    key={msg.id}
                    className={`${styles.resultItem} ${index === safeActiveIndex ? styles.active : ""}`}
                    onClick={() => handleSelect(msg.id)}
                    onMouseEnter={() => setActiveIndex(index)}
                  >
                    <div className={styles.avatar}>
                      {(msg.sender?.fullName || msg.sender?.username || "?").charAt(0).toUpperCase()}
                    </div>
                    <div className={styles.resultBody}>
                      <div className={styles.resultMeta}>
                        <span className={styles.senderName}>
                          {msg.sender?.fullName || msg.sender?.username || "Người dùng"}
                        </span>
                        <span className={styles.time}>{formatTime(msg.createdAt)}</span>
                      </div>
                      <div className={styles.snippet}>{highlightText(msg.content || "", debouncedKeyword)}</div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
