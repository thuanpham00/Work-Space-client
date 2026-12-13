import { Form, Input, Select } from "antd";
import { useEffect, useRef } from "react";
import { ChannelCreationPolicy } from "../../types/workspace.type";
import AvatarUploader from "../AvatarUploader/AvatarUploader";
import type { FormCreateWorkspace } from "./types";

export default function StepWorkspaceInfo() {
  const form = Form.useFormInstance<FormCreateWorkspace>();
  const name = Form.useWatch("name", form);
  /**
   * `preserve: true` → đọc thẳng từ store. Hai field này được set bằng
   * `setFieldsValue` và không có `Form.Item` đăng ký nên `getFieldsValue()`
   * (không argument) sẽ bỏ qua chúng.
   */
  const avatarFile = Form.useWatch("avatarFile", { form, preserve: true });
  const avatarPreview = Form.useWatch("avatarPreview", { form, preserve: true });

  /** Giữ tham chiếu object URL để revoke — URL hiển thị lưu trong form. */
  const previewUrlRef = useRef<string | null>(null);

  // Dọn object URL khi unmount.
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (avatarFile) return;
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, [avatarFile]);

  /** Chỉ hiện preview khi form vẫn còn file (tránh ảnh cũ sau khi reset). */
  const displayedAvatar = avatarFile ? (avatarPreview ?? null) : null;

  const handleAvatarSelect = (file: File) => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);

    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;

    form.setFieldsValue({ avatarFile: file, avatarPreview: url });
  };

  const handleAvatarRemove = () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;

    form.setFieldsValue({ avatarFile: undefined, avatarPreview: undefined });
  };

  return (
    <>
      <Form.Item label="Ảnh đại diện">
        <AvatarUploader
          src={displayedAvatar}
          alt={name || "Ảnh đại diện workspace"}
          size={120}
          onSelect={handleAvatarSelect}
          onRemove={displayedAvatar ? handleAvatarRemove : undefined}
        />
      </Form.Item>

      <Form.Item
        label="Tên workspace"
        name="name"
        rules={[
          { required: true, message: "Tên workspace không được để trống" },
          { max: 255, message: "Tên workspace không được quá 255 ký tự" },
        ]}
      >
        <Input placeholder="Ví dụ: Công ty ABC" maxLength={255} />
      </Form.Item>

      <Form.Item
        label="Mô tả"
        name="description"
        rules={[{ max: 2000, message: "Mô tả không được quá 2000 ký tự" }]}
      >
        <Input.TextArea placeholder="Mô tả ngắn về workspace" rows={3} maxLength={2000} />
      </Form.Item>

      <Form.Item
        label="Ai được tạo kênh"
        name="channelCreationPolicy"
        rules={[{ required: true, message: "Vui lòng chọn chính sách tạo kênh" }]}
      >
        <Select
          options={[
            { value: ChannelCreationPolicy.OWNER_ONLY, label: "Chỉ chủ workspace" },
            { value: ChannelCreationPolicy.ALL_MEMBERS, label: "Tất cả thành viên" },
          ]}
        />
      </Form.Item>
    </>
  );
}
