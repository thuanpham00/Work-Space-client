import { Button, Form, Input, Select, Switch } from "antd";
import { Zap } from "lucide-react";
import { ChannelType } from "../../types/channel.type";
import { QUICK_CHANNEL_TEMPLATE, type FormCreateWorkspace } from "./types";
import styles from "./StepChannelTemplate.module.scss";

export default function StepChannelTemplate() {
  const form = Form.useFormInstance<FormCreateWorkspace>();

  const handleQuickFill = () => {
    form.setFieldsValue(QUICK_CHANNEL_TEMPLATE);
  };

  return (
    <>
      <Form.Item
        label="Tên kênh mẫu"
        name="channelName"
        rules={[{ max: 100, message: "Tên kênh không được quá 100 ký tự" }]}
        extra={
          <div className={styles.hintRow}>
            <span>Bỏ trống nếu không muốn tạo kênh nào</span>
            <Button
              type="link"
              size="small"
              className={styles.quickFill}
              icon={<Zap size={12} />}
              onClick={handleQuickFill}
            >
              Tạo nhanh
            </Button>
          </div>
        }
      >
        <Input placeholder="Ví dụ: general" maxLength={100} />
      </Form.Item>

      <Form.Item
        label="Mô tả kênh"
        name="channelDescription"
        rules={[{ max: 500, message: "Mô tả kênh không được quá 500 ký tự" }]}
      >
        <Input.TextArea placeholder="Mô tả ngắn cho kênh" rows={2} maxLength={500} />
      </Form.Item>

      <Form.Item label="Loại kênh" name="channelType">
        <Select
          options={[
            { value: ChannelType.TEXT, label: "Văn bản (TEXT)" },
            { value: ChannelType.VOICE, label: "Thoại (VOICE)" },
          ]}
        />
      </Form.Item>

      <Form.Item label="Kênh riêng tư" name="channelIsPrivate" valuePropName="checked">
        <Switch />
      </Form.Item>
    </>
  );
}
