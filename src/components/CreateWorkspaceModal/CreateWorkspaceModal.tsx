import { Button, Form, Modal, Steps } from "antd";
import React, { useImperativeHandle, useState } from "react";
import { workspaceAPI } from "../../apis/workspace.api";
import type { CreateWorkspaceBodyType } from "../../types/workspace.type";
import StepWorkspaceInfo from "./StepWorkspaceInfo";
import StepCategory from "./StepCategory";
import StepChannelTemplate from "./StepChannelTemplate";
import StepReview from "./StepReview";
import { DEFAULT_WORKSPACE_FORM, type FormCreateWorkspace } from "./types";
import styles from "./CreateWorkspaceModal.module.scss";

interface CreateWorkspaceModalProps {
  onClose: () => void;
  onSubmitOk?: (workspaceId: string) => void;
}

export interface CreateWorkspaceModal {
  handleCreate: () => void;
}

const STEP_FIELDS: (keyof FormCreateWorkspace)[][] = [
  ["name", "description", "channelCreationPolicy"],
  ["categoryName"],
  ["channelName", "channelDescription", "channelType", "channelIsPrivate"],
  [],
];

const STEP_ITEMS = [
  { title: "Workspace", description: "Thông tin cơ bản" },
  { title: "Chủ đề", description: "Nhóm kênh" },
  { title: "Kênh mẫu", description: "Kênh tạo kèm" },
  { title: "Kiểm tra", description: "Xác nhận lại" },
];

export const CreateWorkspaceModal = React.forwardRef<CreateWorkspaceModal, CreateWorkspaceModalProps>(
  ({ onClose, onSubmitOk }: CreateWorkspaceModalProps, ref) => {
    const [form] = Form.useForm<FormCreateWorkspace>();
    const [visible, setVisible] = useState(false);
    const [current, setCurrent] = useState(0);
    const [loading, setLoading] = useState(false);

    useImperativeHandle(
      ref,
      () => ({
        handleCreate() {
          form.resetFields();
          form.setFieldsValue(DEFAULT_WORKSPACE_FORM);
          setCurrent(0);
          setVisible(true);
        },
      }),
      [form],
    );

    const handleClose = () => {
      onClose?.();
      setVisible(false);
      setCurrent(0);
      form.resetFields();
    };

    const handleNext = async () => {
      await form.validateFields(STEP_FIELDS[current]);
      setCurrent((step) => step + 1);
    };

    const handleSubmit = async () => {
      try {
        setLoading(true);
        await form.validateFields();
        // `true` → lấy cả `avatarFile` (field set bằng setFieldsValue, không đăng ký Form.Item).
        const values = form.getFieldsValue(true);

        // Bước 1: upload avatar (nếu có) TRƯỚC khi tạo workspace —
        // workspace chưa tồn tại nên không dùng được `POST /workspaces/:id/upload`.
        let avatarUrl: string | null = null;
        if (values.avatarFile) {
          const fd = new FormData();
          fd.append("avatar", values.avatarFile);
          const uploadRes = await workspaceAPI.uploadAvatarDraft(fd);
          avatarUrl = uploadRes.data.data.url;
        }

        const channelName = values.channelName?.trim();

        const payload: CreateWorkspaceBodyType = {
          name: values.name.trim(),
          description: values.description?.trim() || null,
          avatar: avatarUrl,
          policy: values.channelCreationPolicy,
          categoryName: values.categoryName?.trim() || undefined,
          channel: channelName
            ? {
                name: channelName,
                description: values.channelDescription?.trim() || null,
                type: values.channelType || "TEXT",
                isPrivate: Boolean(values.channelIsPrivate),
              }
            : null,
        };

        // Bước 2: tạo workspace + chủ đề + kênh mẫu trong 1 transaction ở server.
        // Server emit `workspace_created` cho owner → `useSocketChannel` invalidate
        // `["workspaceList"]`, nên ở đây KHÔNG invalidate tay (tránh gọi 2 lần).
        const res = await workspaceAPI.create(payload);
        const workspace = res.data.data.workspace;

        onSubmitOk?.(workspace.id);
        handleClose();
      } catch {
        // `http.ts` đã toast lỗi → giữ modal mở để user sửa.
      } finally {
        setLoading(false);
      }
    };

    const isLastStep = current === STEP_ITEMS.length - 1;

    const handleSecondary = () => {
      if (current === 0) {
        handleClose();
        return;
      }
      setCurrent((step) => step - 1);
    };

    const stepContent = [
      <StepWorkspaceInfo key="info" />,
      <StepCategory key="category" />,
      <StepChannelTemplate key="channel" />,
      <StepReview key="review" />,
    ];

    return (
      <Modal
        open={visible}
        onCancel={handleClose}
        title="Tạo workspace"
        width={1100}
        style={{ top: 50 }}
        mask={{ closable: false }}
        confirmLoading={loading}
        okText={isLastStep ? "Tạo" : "Tiếp"}
        onOk={isLastStep ? handleSubmit : handleNext}
        styles={{
          body: {
            maxHeight: "75vh",
            overflowY: "auto",
          },
        }}
        classNames={{ body: styles.modalBody }}
        footer={(_, { OkBtn }) => (
          <div className={styles.modalFooter}>
            <Button onClick={handleSecondary}>{current === 0 ? "Huỷ" : "Quay lại"}</Button>
            <OkBtn />
          </div>
        )}
      >
        <Steps current={current} items={STEP_ITEMS} size="small" style={{ marginBottom: 24 }} />

        <Form layout="vertical" form={form}>
          {stepContent.map((content, index) => (
            <div key={STEP_ITEMS[index].title} hidden={index !== current}>
              {content}
            </div>
          ))}
        </Form>
      </Modal>
    );
  },
);
