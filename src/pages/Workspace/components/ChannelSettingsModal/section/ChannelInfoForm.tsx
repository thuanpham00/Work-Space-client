import { useEffect, useState } from "react";
import { App, Button, Col, Form, Input, Row, Switch } from "antd";
import { useQueryClient } from "react-query";
import { channelApi } from "../../../../../apis/channel.api";
import type { Channel, ChannelBody } from "../../../../../types/channel.type";
import styles from "../ChannelSettingsModal.module.scss";
import SelectorCategoryWorkspace from "../../../../../components/Selector/SelectorCategoryWorkspace";
import Loading from "../../../../../components/Loading/Loading";
import { useChannelStore } from "../../../../../store/channelStore";

interface ChannelInfoFormProps {
  channel: Channel;
  isLoading: boolean;
  onCancel: () => void;
}

const ChannelInfoForm = ({ channel, isLoading, onCancel }: ChannelInfoFormProps) => {
  const [form] = Form.useForm<Partial<ChannelBody>>();
  const { notification } = App.useApp();
  const [loading, setLoading] = useState(false);
  const queryClient = useQueryClient();
  const updateChannelMeta = useChannelStore((state) => state.updateChannelMeta);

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

      updateChannelMeta(values.name ?? channel.name, values.isPrivate ?? channel.isPrivate);

      notification.success({
        message: "Đã cập nhật thông tin kênh",
        placement: "topRight",
        duration: 4,
      });
      queryClient.invalidateQueries({ queryKey: ["channelDetail", channel.id] });
      queryClient.invalidateQueries({ queryKey: ["workspace", channel.workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["ChannelRequestList", channel.id] });
      queryClient.invalidateQueries({ queryKey: ["friendInviteChannel", channel.id] });
      queryClient.invalidateQueries({ queryKey: ["linkInviteChannel", channel.id] });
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
        <Row gutter={16} style={{ width: "100%" }}>
          <Col span={12}>
            <SelectorCategoryWorkspace workspaceId={channel.workspaceId} visible />
          </Col>

          <Col span={12}>
            <Form.Item label="Loại kênh">
              <Input value={channel?.type ?? ""} disabled />
            </Form.Item>
          </Col>

          <Col span={24}>
            <Form.Item
              label="Tên kênh"
              name="name"
              rules={[{ required: true, message: "Vui lòng nhập tên kênh" }]}
            >
              <Input placeholder="Nhập tên kênh" />
            </Form.Item>
          </Col>

          <Col span={24}>
            <Form.Item label="Mô tả" name="description">
              <Input.TextArea rows={3} placeholder="Mô tả kênh" />
            </Form.Item>
          </Col>

          <Col span={12}>
            <Form.Item label="Kênh riêng tư" name="isPrivate" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Col>
        </Row>
        <div className={styles.formActions}>
          <Button onClick={onCancel}>Hủy</Button>
          <Button type="primary" loading={loading} onClick={handleSubmit}>
            Lưu thay đổi
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default ChannelInfoForm;
