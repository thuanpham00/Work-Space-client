import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { App, Button, Form, Input, Menu, type MenuProps, Modal, Select } from "antd";
import { SettingOutlined, TeamOutlined } from "@ant-design/icons";
import { useMutation, useQuery } from "react-query";
import styles from "./WorkspaceSettingsModal.module.scss";
import { workspaceAPI } from "../../../../apis/workspace.api";
import { ChannelCreationPolicy } from "../../../../types/workspace.type";

export type WorkspaceSettingsModalRef = {
  handleOpen: () => void;
  handleClose: () => void;
};

interface WorkspaceSettingsModalProps {
  workspaceId: string;
  workspaceName?: string;
  onClose?: () => void;
}

type MenuItem = Required<MenuProps>["items"][number];

const items: MenuItem[] = [
  {
    key: "workspace-setting",
    label: "Cài đặt workspace",
    icon: <SettingOutlined />,
  },
  {
    key: "workspace-members",
    label: "Tổng thành viên (các kênh)",
    icon: <TeamOutlined />,
  },
];

const policyOptions = [
  { label: "Chỉ owner workspace", value: ChannelCreationPolicy.OWNER_ONLY },
  { label: "Tất cả thành viên", value: ChannelCreationPolicy.ALL_MEMBERS },
];

const WorkspaceSettingsModal = forwardRef<WorkspaceSettingsModalRef, WorkspaceSettingsModalProps>(
  ({ workspaceId, workspaceName = "workspace", onClose }, ref) => {
    const { notification } = App.useApp();

    const [open, setOpen] = useState(false);
    const [activeKey, setActiveKey] = useState<string>("workspace-setting");
    const [selectedPolicy, setSelectedPolicy] = useState<ChannelCreationPolicy>(
      ChannelCreationPolicy.OWNER_ONLY,
    );

    useImperativeHandle(ref, () => ({
      handleOpen: () => setOpen(true),
      handleClose: () => setOpen(false),
    }));

    const { data: workSpaceDetail, isLoading } = useQuery({
      queryKey: ["workspace", workspaceId],
      queryFn: () => workspaceAPI.getWorkspaceById(workspaceId),
      enabled: !!workspaceId,
      staleTime: 1000 * 60 * 5,
      keepPreviousData: true,
    });

    const workspace = workSpaceDetail?.data.data.workspace;
    const savedPolicy = workspace?.channelCreationPolicy ?? ChannelCreationPolicy.OWNER_ONLY;

    // Sync select về giá trị server mỗi khi workspace load lại
    useEffect(() => {
      setSelectedPolicy(savedPolicy);
    }, [savedPolicy]);

    const updatePolicyMutation = useMutation({
      mutationFn: (policy: ChannelCreationPolicy) =>
        workspaceAPI.updateChannelCreationPolicy(workspaceId, policy),
      onSuccess: () => {
        notification.success({
          message: "Đã cập nhật chính sách tạo kênh",
          placement: "topRight",
          duration: 4,
        });
      },
    });

    const handleClick: MenuProps["onClick"] = ({ key }) => {
      setActiveKey(key);
    };

    const handleCancel = () => {
      setOpen(false);
      onClose?.();
    };

    const handleSubmit = () => {
      updatePolicyMutation.mutate(selectedPolicy);
    };

    const renderSettingForm = () => (
      <Form layout="vertical" className={styles.settingForm}>
        <Form.Item label="Tên workspace">
          <Input value={workspace?.name ?? workspaceName} disabled />
        </Form.Item>

        <Form.Item label="Mô tả">
          <Input.TextArea value={workspace?.description ?? ""} disabled rows={3} />
        </Form.Item>

        <Form.Item label="Ai là người có quyền tạo kênh">
          <Select
            value={selectedPolicy}
            onChange={setSelectedPolicy}
            style={{ width: "100%" }}
            options={policyOptions}
          />
        </Form.Item>

        <div className={styles.formActions}>
          <Button onClick={handleCancel}>Hủy</Button>
          <Button type="primary" loading={updatePolicyMutation.isLoading} onClick={handleSubmit}>
            Lưu thay đổi
          </Button>
        </div>
      </Form>
    );

    const renderPlaceholder = () => (
      <div className={styles.placeholder}>
        <div className={styles.placeholderIcon}>
          {activeKey === "workspace-members" ? <TeamOutlined /> : <SettingOutlined />}
        </div>
        <h3 className={styles.placeholderTitle}>Tổng thành viên (các kênh)</h3>
        <p className={styles.placeholderDesc}>
          Nội dung cho mục <strong>{activeKey}</strong> sẽ được implement sau
        </p>
        <div className={styles.placeholderBadge}>{activeKey}</div>
      </div>
    );

    const renderContent = () => {
      if (isLoading && !workspace) {
        return <div className={styles.placeholder}>Đang tải...</div>;
      }

      if (activeKey === "workspace-setting") {
        return renderSettingForm();
      }

      return renderPlaceholder();
    };

    return (
      <Modal
        open={open}
        onCancel={handleCancel}
        footer={null}
        width="90vw"
        height="90vh"
        centered
        destroyOnClose
        rootClassName={styles.modalRoot}
        title={"Cài đặt workspace"}
      >
        <div className={styles.wrapper}>
          <Menu
            mode="inline"
            items={items}
            selectedKeys={[activeKey]}
            onClick={handleClick}
            className={styles.menu}
          />

          <div className={styles.content}>{renderContent()}</div>
        </div>
      </Modal>
    );
  },
);

WorkspaceSettingsModal.displayName = "WorkspaceSettingsModal";

export default WorkspaceSettingsModal;
