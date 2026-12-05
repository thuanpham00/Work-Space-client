import { useRef, useState } from "react";
import { App, Button, Image, Popconfirm } from "antd";
import { CameraOutlined, DeleteOutlined, LoadingOutlined } from "@ant-design/icons";
import AvatarFallback from "../AvatarFallback/AvatarFallback";
import styles from "./AvatarUploader.module.scss";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE_BYTES = 2 * 1024 * 1024;

interface AvatarUploaderProps {
  src?: string | null;
  alt: string;
  size?: number;
  loading?: boolean;
  onSelect: (file: File) => void;
  onRemove?: () => void;
}

export default function AvatarUploader({
  src,
  alt,
  size = 120,
  loading = false,
  onSelect,
  onRemove,
}: AvatarUploaderProps) {
  const { notification } = App.useApp();
  const [previewOpen, setPreviewOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset value để chọn lại cùng 1 file vẫn bắn `change`.
    e.target.value = "";
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      notification.error({
        message: "Định dạng ảnh không hợp lệ",
        description: "Chỉ chấp nhận file JPG, PNG hoặc WEBP.",
        placement: "topRight",
        duration: 4,
      });
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      notification.error({
        message: "Ảnh quá lớn",
        description: "Ảnh phải nhỏ hơn 2MB.",
        placement: "topRight",
        duration: 4,
      });
      return;
    }

    onSelect(file);
  };

  const hasAvatar = Boolean(src);

  return (
    <div className={styles.wrapper}>
      {/* Phần hiển thị ảnh — click vào cũng mở file picker. */}
      <label className={styles.avatarButton}>
        <AvatarFallback src={src} alt={alt} size={size} showStatus={false} />

        <span className={`${styles.overlay} ${loading ? styles.overlayLoading : ""}`} aria-hidden="true">
          {loading ? <LoadingOutlined spin /> : <CameraOutlined />}
        </span>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(",")}
          onChange={handleChange}
          className={styles.hiddenInput}
          disabled={loading}
          aria-label={hasAvatar ? "Đổi ảnh đại diện" : "Tải ảnh đại diện lên"}
        />
      </label>

      {/* Phần hành động: đổi ảnh / xem ảnh / xoá ảnh. */}
      <div className={styles.actions}>
        <Button
          type="text"
          size="small"
          icon={<CameraOutlined />}
          onClick={() => inputRef.current && inputRef.current.click()}
          disabled={loading}
        >
          {hasAvatar ? "Đổi ảnh" : "Tải ảnh lên"}
        </Button>

        {hasAvatar && (
          <>
            <Button type="text" size="small" onClick={() => setPreviewOpen(true)} disabled={loading}>
              Xem ảnh
            </Button>

            {onRemove && (
              <Popconfirm
                title="Xoá ảnh đại diện?"
                description="Ảnh sẽ được gỡ khỏi hồ sơ của bạn."
                okText="Xoá"
                cancelText="Huỷ"
                onConfirm={onRemove}
                disabled={loading}
              >
                <Button type="text" size="small" danger icon={<DeleteOutlined />} disabled={loading}>
                  Xoá ảnh
                </Button>
              </Popconfirm>
            )}
          </>
        )}
      </div>

      <p className={styles.hint}>JPG, PNG hoặc WEBP · tối đa 2MB</p>

      {/* Preview ảnh lớn — pattern giống `UploadMultipleFile`. */}
      {src && (
        <Image
          styles={{ root: { display: "none" } }}
          preview={{
            open: previewOpen,
            onOpenChange: (visible) => setPreviewOpen(visible),
            afterOpenChange: (visible) => !visible && setPreviewOpen(false),
          }}
          src={src}
        />
      )}
    </div>
  );
}
