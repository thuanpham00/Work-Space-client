import { io } from "socket.io-client";
import dayjs from "dayjs";

export const generateSocket = (accessToken: string) => {
  return io(import.meta.env.VITE_URL_API_SERVER, {
    auth: {
      Authorization: `Bearer ${accessToken}`,
    },
    // Ưu tiên WebSocket, fallback về polling nếu cần
    transports: ["websocket", "polling"],

    // Tự reconnect khi mất mạng
    reconnection: true, // Cho phép Socket.IO tự động kết nối lại khi mất kết nối.
    reconnectionAttempts: Infinity, // Quy định Socket.IO thử reconnect bao nhiêu lần.
    reconnectionDelay: 1000, // Thời gian chờ trước lần thử reconnect đầu tiên (milliseconds).
    reconnectionDelayMax: 5000, // Thời gian chờ tối đa giữa các lần thử reconnect (milliseconds).

    timeout: 10000, // Thời gian chờ kết nối ban đầu.

    autoConnect: false, // Tự động kết nối khi khởi tạo.
  });
};

// so sánh 2 tin nhắn nếu 2 tin nhắn có thời gian gửi dưới 1 phút gần nhau thì trả về true
export const compareMessageTime = (createdAt1: string, createdAt2: string) => {
  const time1 = new Date(createdAt1);
  const time2 = new Date(createdAt2);
  const diff = time1.getTime() - time2.getTime();
  return diff < 60000;
};

/**
 * Format thời gian rút gọn cho gutter (hiển thị khi hover tin nhắn).
 *
 * - Hôm nay      → `8:59 PM`
 * - Hôm qua      → `Yesterday 8:59 PM`
 * - Ngày khác    → `12/05/2026 8:59 PM`
 *
 * Dùng `en-GB` để ngày/tháng theo thứ tự DD/MM/YYYY (gọn hơn MM/DD/YYYY).
 */
export const formatMessageTimeShort = (dateString: string | number | Date) => {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const yesterday = new Date(now.getTime() - 86400000);
  const isYesterday =
    yesterday.getDate() === date.getDate() &&
    yesterday.getMonth() === date.getMonth() &&
    yesterday.getFullYear() === date.getFullYear();

  const timeString = date.toLocaleTimeString("en-GB", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (isToday) return timeString;
  if (isYesterday) return `Yesterday ${timeString}`;

  const dayString = date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  return `${dayString} ${timeString}`;
};

export const formatMessageTime = (dateString: string | number | Date) => {
  if (!dateString) return "";
  const date = new Date(dateString);
  const now = new Date();

  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();
  const isYesterday =
    new Date(now.getTime() - 86400000).getDate() === date.getDate() &&
    new Date(now.getTime() - 86400000).getMonth() === date.getMonth() &&
    new Date(now.getTime() - 86400000).getFullYear() === date.getFullYear();

  const timeOptions: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };
  const timeString = date.toLocaleTimeString(undefined, timeOptions);

  if (isToday) {
    return `Today at ${timeString}`;
  } else if (isYesterday) {
    return `Yesterday at ${timeString}`;
  } else {
    const dateOptions: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" };
    return `${date.toLocaleDateString(undefined, dateOptions)} ${timeString}`;
  }
};

export const formatDateString = (isoString: string, format: string = "DD-MM-YYYY") => {
  return dayjs(isoString).format(format);
};

// Format file size từ bytes sang KB, MB, GB...
export const formatFileSize = (bytes: number | string): string => {
  const numBytes = typeof bytes === "string" ? Number(bytes) : bytes;
  if (!numBytes || isNaN(numBytes) || numBytes < 0) return "0 B";

  const units = ["B", "KB", "MB", "GB", "TB"];
  const k = 1024;
  const i = Math.min(Math.floor(Math.log(numBytes) / Math.log(k)), units.length - 1);
  const size = numBytes / Math.pow(k, i);

  // Hiển thị 1-2 chữ số thập phân nếu >= KB, ngược lại hiển thị số nguyên
  return size < 10 && i > 0
    ? `${size.toFixed(1)} ${units[i]}`
    : `${Math.round(size)} ${units[i]}`;
};
