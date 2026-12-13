import { Button, Form, Input } from "antd";
import { FolderPlus } from "lucide-react";
import { QUICK_CATEGORY_TEMPLATE, type FormCreateWorkspace } from "./types";
import styles from "./StepChannelTemplate.module.scss";

/**
 * Bước 2: chủ đề (CategoryChannel) đầu tiên của workspace.
 *
 * DB bắt buộc channel phải thuộc 1 category (sidebar nhóm kênh theo chủ đề),
 * nên chủ đề luôn được tạo — bỏ trống thì server dùng "Chung".
 */
export default function StepCategory() {
  const form = Form.useFormInstance<FormCreateWorkspace>();

  const handleQuickFill = () => {
    form.setFieldsValue(QUICK_CATEGORY_TEMPLATE);
  };

  return (
    <>
      <Form.Item
        label="Tên chủ đề"
        name="categoryName"
        rules={[{ max: 100, message: "Tên chủ đề không được quá 100 ký tự" }]}
        extra={
          <div className={styles.hintRow}>
            <span>Bỏ trống để dùng chủ đề mặc định “Chung”</span>
            <Button
              type="link"
              size="small"
              className={styles.quickFill}
              icon={<FolderPlus size={12} />}
              onClick={handleQuickFill}
            >
              Dùng “Chung”
            </Button>
          </div>
        }
      >
        <Input placeholder="Ví dụ: Chung" maxLength={100} />
      </Form.Item>
    </>
  );
}
