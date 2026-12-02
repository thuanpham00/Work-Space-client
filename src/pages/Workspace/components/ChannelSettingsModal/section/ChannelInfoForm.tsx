import { useEffect, useState } from "react";
import { App, Button, Form, Input, Switch } from "antd";
import { channelApi } from "../../../../../apis/channel.api";
import type { Channel, ChannelBody } from "../../../../../types/channel.type";
import { ChannelMemberRole } from "../../../../../types/channel.type";
import { useChannelStore } from "../../../../../store/channelStore";
import styles from "../ChannelSettingsModal.module.scss";
import SelectorCategoryWorkspace from "../../../../../components/Selector/SelectorCategoryWorkspace";
import Loading from "../../../../../components/Loading/Loading";

interface ChannelInfoFormProps {
  channel: Channel;
  isLoading: boolean;
  onCancel: () => void;
}

const ChannelInfoForm = ({ channel, isLoading, onCancel }: ChannelInfoFormProps) => {
  const [form] = Form.useForm<Partial<ChannelBody>>();
  const { notification } = App.useApp();
  const [loading, setLoading] = useState(false);

  const channelRole = useChannelStore((state) => state.channelRole);
  const canManage = channelRole === ChannelMemberRole.OWNER || channelRole === ChannelMemberRole.ADMIN;

  useEffect(() => {
    if (channel) {
      form.setFieldsValue({
        name: channel.name,
        description: channel.description,
        isPrivate: channel.isPrivate,
        categoryId: channel.category.id,
      });
    }
  }, [channel, form]);

  const handleSubmit = async () => {
    try {
      setLoading(true);
      const values = await form.validateFields();
      await channelApi.updateInfo(channel.id, values);

      notification.success({
        message: "Đã cập nhật thông tin kênh",
        placement: "topRight",
        duration: 4,
      });
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  if (isLoading) {
    return <Loading tip="Đang tải..." size="default" />;
  }

  return (
    <div className={styles.infoForm}>
      <Form layout="vertical" form={form}>
        <div className={styles.infoGrid}>
          <SelectorCategoryWorkspace workspaceId={channel.workspaceId} visible canManage={canManage}/>

          <Form.Item label="Loại kênh">
            <Input value={channel?.type ?? ""} disabled />
          </Form.Item>

          <Form.Item
            className={styles.infoGridFull}
            label="Tên kênh"
            name="name"
            rules={canManage ? [{ required: true, message: "Vui lòng nhập tên kênh" }] : []}
          >
            <Input placeholder="Nhập tên kênh" disabled={!canManage} />
          </Form.Item>

          <Form.Item className={styles.infoGridFull} label="Mô tả" name="description">
            <Input.TextArea rows={3} placeholder="Mô tả kênh" disabled={!canManage} />
          </Form.Item>

          <Form.Item label="Kênh riêng tư" name="isPrivate" valuePropName="checked">
            <Switch disabled={!canManage} />
          </Form.Item>
        </div>

        {canManage ? (
          <div className={styles.formActions}>
            <Button onClick={onCancel}>Hủy</Button>
            <Button type="primary" loading={loading} onClick={handleSubmit}>
              Lưu thay đổi
            </Button>
          </div>
        ) : (
          <div className={styles.formActions}>
            <span className={styles.readonlyHint}>
              Chỉ chủ kênh (OWNER) và quản trị viên (ADMIN) mới có thể chỉnh sửa thông tin kênh.
            </span>
            <Button onClick={onCancel}>Đóng</Button>
          </div>
        )}
      </Form>
    </div>
  );
};

export default ChannelInfoForm;
