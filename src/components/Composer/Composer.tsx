/* eslint-disable @typescript-eslint/no-explicit-any */
import { Smile, Send, FileChartColumn, Plus, UploadIcon, ChartNoAxesCombined, X } from "lucide-react";
import styles from "./Composer.module.scss";
import EmojiMessage from "../EmojiMessage/EmojiMessage";
import { useState, useRef, useEffect } from "react";
import { messageType, type Message, type MessageType, type TypeDisplayMessage } from "../../types/message.type";
import GifPicker from "../GiphyMessage/GiphyMessage";
import { AiOutlineGif } from "react-icons/ai";
import { useBaseStore } from "../../store/baseStore";
import { useUserStore } from "../../store/userStore";
import { Button, Dropdown, type UploadFile } from "antd";
import type { UploadMultipleFileRef } from "../UploadMultipleFile/UploadMultipleFile";
import UploadMultipleFile from "../UploadMultipleFile/UploadMultipleFile";

interface ComposerProps {
  channelId: string;
  /** User đích của DM chưa có channel (tin đầu tiên sẽ tạo channel). */
  targetUserId?: string;
  /** Ack có channelId thật sau khi tin đầu tạo DM → DirectChat chuyển sang channel thật. */
  onChannelCreated?: (channelId: string) => void;
  editingMessage?: Message | null;
  onCancelEdit?: () => void;
  onSubmitEdit?: (content: string) => void;
  replyTo?: Message | null;
  onCancelReply?: () => void;
}

export default function Composer({
  channelId,
  targetUserId = "",
  onChannelCreated,
  editingMessage = null,
  onCancelEdit,
  onSubmitEdit,
  replyTo = null,
  onCancelReply,
}: ComposerProps) {
  const [inputValue, setInputValue] = useState("");
  const socket = useBaseStore((app) => app.socket);
  const myId = useUserStore((app) => app.user?.id);
  const [typeMessage] = useState<MessageType>(messageType.TEXT);
  const [fileList, setFileList] = useState<UploadFile[]>([]);

  const uploadRef = useRef<UploadMultipleFileRef>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [typeDisplayMessage, setTypeDisplayMessage] = useState<TypeDisplayMessage | null>(null);
  const actionBtnWrapperRef = useRef<HTMLDivElement>(null);

  // Vào edit mode: đổ nội dung cũ vào input (adjust state ngay trong render theo pattern React,
  // tránh setState trong effect gây cascading render).
  const [syncedEditingId, setSyncedEditingId] = useState<string | null>(null);
  if (editingMessage && editingMessage.id !== syncedEditingId) {
    setSyncedEditingId(editingMessage.id);
    setInputValue(editingMessage.content);
  } else if (!editingMessage && syncedEditingId) {
    setSyncedEditingId(null);
  }

  useEffect(() => {
    if (!editingMessage) return;
    inputRef.current?.focus();
  }, [editingMessage]);

  // Bắt đầu reply → focus input để gõ ngay.
  useEffect(() => {
    if (!replyTo) return;
    inputRef.current?.focus();
  }, [replyTo]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const isOutsideButtons = actionBtnWrapperRef.current && !actionBtnWrapperRef.current.contains(target);

      if (isOutsideButtons) {
        setTypeDisplayMessage(null);
      }
    };

    if (typeDisplayMessage) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [typeDisplayMessage]);

  const handleSendMessage = (e?: React.FormEvent | React.KeyboardEvent) => {
    e?.preventDefault();

    // Đang chỉnh sửa: lưu nội dung mới thay vì gửi tin mới.
    if (editingMessage) {
      const next = inputValue.trim();
      if (!next) return;
      onSubmitEdit?.(next);
      setInputValue("");
      return;
    }

    if (!inputValue.trim() && fileList.length === 0) return;

    socket?.emit(
      "send_message",
      {
        ...(channelId ? { channel_id: channelId } : { target_user_id: targetUserId }),
        content: inputValue,
        message_type: typeMessage,
        files: fileList,
        ...(replyTo ? { reply_to_id: replyTo.id } : {}),
      },
      (ack) => {
        if (ack?.ok && ack.channelId && !channelId) {
          onChannelCreated?.(ack.channelId);
        }
      },
    );
    setInputValue("");
    setFileList([]);
    onCancelReply?.();
  };

  const handleCancelEdit = () => {
    onCancelEdit?.();
    setInputValue("");
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape" && editingMessage) {
      e.preventDefault();
      handleCancelEdit();
      return;
    }

    if (e.key === "Escape" && replyTo) {
      e.preventDefault();
      onCancelReply?.();
    }
  };

  const handleSendGiphyMessage = (gif: any) => {
    socket?.emit("send_gif", {
      channel_id: channelId,
      file_name: gif.title,
      file_url: gif.images.fixed_width.url,
      mime_type: "image/gif",
      file_size: gif.images.fixed_width.size,
    });
  };

  const items = [
    {
      key: "upload",
      label: "Tải Lên Tệp",
      icon: <UploadIcon size={14} />,
      onClick() {
        uploadRef.current?.handleClick(channelId);
      },
    },
    {
      key: "poll",
      label: "Tạo khảo sát",
      icon: <ChartNoAxesCombined size={14} />,
    },
  ];

  return (
    <div className={styles.inputForm}>
      {replyTo && !editingMessage && (
        <div className={styles.replyBar}>
          <div className={styles.replyInfo}>
            <span className={styles.replyLabel}>Đang trả lời</span>
            <span className={styles.replyAuthor}>
              {replyTo.senderId === myId
                ? "Bạn"
                : replyTo.sender?.nickname?.trim() ||
                  replyTo.sender?.fullName?.trim() ||
                  replyTo.sender?.username?.trim() ||
                  "Người dùng"}
            </span>
            <span className={styles.replySnippet}>
              {replyTo.deletedAt
                ? "Tin nhắn đã bị xóa"
                : replyTo.content?.trim() || "[Tệp đính kèm]"}
            </span>
          </div>
          <button
            type="button"
            className={styles.editingCancel}
            onClick={onCancelReply}
            aria-label="Huỷ trả lời"
          >
            <X size={14} />
          </button>
        </div>
      )}
      {editingMessage && (
        <div className={styles.editingBar}>
          <span className={styles.editingText}>Đang chỉnh sửa tin nhắn</span>
          <button type="button" className={styles.editingCancel} onClick={handleCancelEdit} aria-label="Huỷ chỉnh sửa">
            <X size={14} />
          </button>
        </div>
      )}
      <form onSubmit={handleSendMessage}>
        <div className={styles.inputContainer}>
          <UploadMultipleFile
            ref={uploadRef}
            onSubmit={setFileList}
            fileList={fileList}
            setFileList={setFileList}
          />

          <div className={styles.inputWrapper}>
            <Dropdown menu={{ items }} trigger={["click"]} placement="topLeft">
              <Button type="link" icon={<Plus />} />
            </Dropdown>

            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={editingMessage ? "Chỉnh sửa tin nhắn..." : replyTo ? "Trả lời tin nhắn..." : "Nhắn"}
              className={styles.chatInput}
            />
            <div className={styles.inputActions} ref={actionBtnWrapperRef}>
              <button type="button" className={styles.actionBtn}>
                <FileChartColumn size={20} />
              </button>

              <button
                type="button"
                className={`${styles.actionBtn} ${typeDisplayMessage === "gif" ? styles.active : ""}`}
                onClick={() => {
                  if (typeDisplayMessage === "gif") {
                    setTypeDisplayMessage(null);
                  } else {
                    setTypeDisplayMessage("gif");
                  }
                }}
              >
                <AiOutlineGif size={20} />
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${typeDisplayMessage === "emoji" ? styles.active : ""}`}
                onClick={() => {
                  if (typeDisplayMessage === "emoji") {
                    setTypeDisplayMessage(null);
                  } else {
                    setTypeDisplayMessage("emoji");
                  }
                }}
              >
                <Smile size={20} />
              </button>
              {(inputValue.trim() || fileList.length > 0) && (
                <button type="submit" className={styles.sendBtn}>
                  <Send size={18} />
                </button>
              )}

              <EmojiMessage setContent={setInputValue} show={typeDisplayMessage as TypeDisplayMessage} />

              <GifPicker show={typeDisplayMessage as TypeDisplayMessage} onSubmit={handleSendGiphyMessage} />
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
