import type { EmojiClickData } from "emoji-picker-react";

/**
 * Emoji đã rút gọn để JSON-serializable (persist được trong localStorage).
 *
 * KHÔNG dùng `EmojiClickData` của `emoji-picker-react` vì nó có hàm `getImageUrl`
 * → `JSON.stringify` bỏ qua hàm → sau khi rehydrate object thiếu field
 * → gọi `getImageUrl()` sẽ throw TypeError.
 */
export type EmojiType = {
  /** Codepoint hex lowercase — canonical key, vd "1f44d", "2764-fe0f" */
  unified: string;
  /** Ký tự emoji thật để render bằng font OS — vd "👍" */
  emoji: string;
  /** Shortcode chính, vd "+1" (không có dấu ":") */
  shortcode: string;
};

export const DEFAULT_QUICK_EMOJIS: EmojiType[] = [
  { unified: "1f44d", emoji: "👍", shortcode: "+1" },
  { unified: "2764-fe0f", emoji: "❤️", shortcode: "heart" },
  { unified: "1f602", emoji: "😂", shortcode: "joy" },
];

/** Chuyển dữ liệu từ `emoji-picker-react` sang type thuần để lưu trong store. */
export const toEmojiType = (data: EmojiClickData): EmojiType => ({
  unified: data.unified,
  emoji: data.emoji,
  shortcode: data.names[0] ?? data.unified,
});
