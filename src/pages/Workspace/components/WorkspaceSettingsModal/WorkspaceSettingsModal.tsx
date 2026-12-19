import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { App, Button, Empty, Form, Input, Menu, type MenuProps, Modal, Select, Spin, Tree } from "antd";
import type { TreeDataNode } from "antd";
import { SettingOutlined, TeamOutlined } from "@ant-design/icons";
import { Folder, Hash, Lock, Search } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import styles from "./WorkspaceSettingsModal.module.scss";
import { workspaceAPI } from "../../../../apis/workspace.api";
import {
  ChannelCreationPolicy,
  type UpdateWorkspaceBodyType,
  WorkspaceMemberRole,
} from "../../../../types/workspace.type";
import { ChannelMemberRole } from "../../../../types/channel.type";
import AvatarFallback from "../../../../components/AvatarFallback/AvatarFallback";
import AvatarUploader from "../../../../components/AvatarUploader/AvatarUploader";
import { path } from "../../../../utils/path";

export type WorkspaceSettingsModalRef = {
  handleOpen: () => void;
  handleClose: () => void;
};

interface WorkspaceSettingsModalProps {
  workspaceId: string;
  workspaceName?: string;
  onClose?: () => void;
}

/** Giá trị form cài đặt workspace. */
type WorkspaceSettingFormValues = {
  name: string;
  description?: string;
  policy: ChannelCreationPolicy;
};

type MenuItem = Required<MenuProps>["items"][number];

/** Key của các tab trong menu cài đặt workspace. */
const MENU_KEY = {
  SETTING: "workspace-setting",
  MEMBERS: "workspace-members",
  ADVANCED: "workspace-advanced",
} as const;

const policyOptions = [
  { label: "Chỉ người tạo kênh workspace", value: ChannelCreationPolicy.OWNER_ONLY },
  { label: "Tất cả thành viên", value: ChannelCreationPolicy.ALL_MEMBERS },
];

const CHANNEL_ROLE_LABEL: Record<string, string> = {
  [ChannelMemberRole.OWNER]: "Người tạo kênh",
  [ChannelMemberRole.ADMIN]: "Quản trị viên",
  [ChannelMemberRole.MEMBER]: "Thành viên",
};

const getMemberDisplayName = (member: {
  displayName: string | null;
  fullName: string | null;
  username: string | null;
}): string => member.displayName ?? member.fullName ?? member.username ?? "Người dùng";

const WorkspaceSettingsModal = forwardRef<WorkspaceSettingsModalRef, WorkspaceSettingsModalProps>(
  ({ workspaceId, workspaceName = "workspace", onClose }, ref) => {
    const { notification } = App.useApp();
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    const [form] = Form.useForm<WorkspaceSettingFormValues>();
    const [open, setOpen] = useState(false);
    const [activeKey, setActiveKey] = useState<string>("workspace-setting");

    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
    const previewUrlRef = useRef<string | null>(null);

    const [avatarRemoved, setAvatarRemoved] = useState(false);

    const [treeSearch, setTreeSearch] = useState("");
    const [expandedKeys, setExpandedKeys] = useState<string[]>([]);
    const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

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

    const {
      data: membersTreeData,
      isLoading: isTreeLoading,
      isError: isTreeError,
    } = useQuery({
      queryKey: ["workspaceMembersTree", workspaceId],
      queryFn: () => workspaceAPI.getWorkspaceMembersTree(workspaceId),
      enabled: !!workspaceId && activeKey === MENU_KEY.MEMBERS,
      staleTime: 1000 * 60 * 2,
      keepPreviousData: true,
    });

    const membersTree = membersTreeData?.data.data.membersTree;

    // Chỉ OWNER workspace được xem cây thành viên → ẩn tab + không gọi API.
    const isWorkspaceOwner = workspace?.role === WorkspaceMemberRole.OWNER;

    // Menu: chỉ owner mới thấy tab "Tổng thành viên" và "Nâng cao".
    const menuItems = useMemo<MenuItem[]>(() => {
      const base: MenuItem[] = [
        {
          key: MENU_KEY.SETTING,
          label: "Cài đặt workspace",
          icon: <SettingOutlined />,
        },
      ];

      if (!isWorkspaceOwner) return base;

      return [
        ...base,
        {
          key: MENU_KEY.MEMBERS,
          label: "Tổng thành viên (các kênh)",
          icon: <TeamOutlined />,
        },
        {
          key: MENU_KEY.ADVANCED,
          label: "Nâng cao",
          icon: <SettingOutlined />,
        },
      ];
    }, [isWorkspaceOwner]);

    useEffect(() => {
      if (!workspace) return;

      form.setFieldsValue({
        name: workspace.name ?? workspaceName,
        description: workspace.description ?? "",
        policy: workspace.channelCreationPolicy ?? ChannelCreationPolicy.OWNER_ONLY,
      });
    }, [form, workspace, workspaceName]);

    // Dọn object URL khi unmount.
    useEffect(() => {
      return () => {
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      };
    }, []);

    const updateWorkspaceMutation = useMutation({
      mutationFn: (data: UpdateWorkspaceBodyType) => workspaceAPI.updateWorkspace(workspaceId, data),
      onSuccess: () => {
        notification.success({
          message: "Đã cập nhật workspace",
          placement: "topRight",
          duration: 4,
        });
      },
    });

    const uploadAvatarMutation = useMutation({
      mutationFn: (formData: FormData) => workspaceAPI.uploadAvatar(workspaceId, formData),
    });

    // === Đóng workspace (soft delete) ===
    const [closeModalOpen, setCloseModalOpen] = useState(false);
    const [confirmName, setConfirmName] = useState("");
    const currentWorkspaceName = workspace?.name ?? workspaceName;

    const closeWorkspaceMutation = useMutation({
      mutationFn: () => workspaceAPI.closeWorkspace(workspaceId),
      onSuccess: () => {
        notification.success({
          message: `Đã đóng workspace ${currentWorkspaceName}`,
          placement: "topRight",
          duration: 4,
        });
        setCloseModalOpen(false);
        setConfirmName("");
        setOpen(false);
        onClose?.();
        // Workspace đã đóng → rời trang để không hiện màn 404 sau refetch.
        navigate(path.friends);
      },
    });

    const displayedAvatar = avatarRemoved ? null : (avatarPreview ?? workspace?.avatar ?? null);

    // === Dựng cây (Tree) từ dữ liệu members-tree ===
    // Cấu trúc: Category → Channel → Member.
    const treeData = useMemo<TreeDataNode[]>(() => {
      if (!membersTree) return [];

      const search = treeSearch.trim().toLowerCase();

      const categories: TreeDataNode[] = [];

      for (const category of membersTree.categories) {
        const channelNodes: TreeDataNode[] = [];

        for (const channel of category.channels) {
          // Lọc theo tên channel hoặc tên thành viên bên trong.
          const matchedMembers = search
            ? channel.members.filter((member) => {
                const name = getMemberDisplayName(member).toLowerCase();
                const username = member.username?.toLowerCase() ?? "";
                return name.includes(search) || username.includes(search);
              })
            : channel.members;

          const channelName = channel.name ?? "Kênh không tên";
          const channelMatches = search ? channelName.toLowerCase().includes(search) : false;

          // Không có member nào match và tên channel cũng không match → bỏ channel.
          if (search && matchedMembers.length === 0 && !channelMatches) continue;

          const memberNodes: TreeDataNode[] = matchedMembers.map((member) => ({
            key: `member-${member.userId}-${channel.id}`,
            title: (
              <div className={styles.treeMember}>
                <AvatarFallback
                  src={member.avatar}
                  alt={getMemberDisplayName(member)}
                  size={24}
                  showStatus={false}
                />
                <span className={styles.treeMemberName}>{getMemberDisplayName(member)}</span>
                <span
                  className={`${styles.treeMemberRole} ${
                    member.role === ChannelMemberRole.OWNER
                      ? styles.treeMemberRoleOwner
                      : member.role === ChannelMemberRole.ADMIN
                        ? styles.treeMemberRoleAdmin
                        : ""
                  }`}
                >
                  {CHANNEL_ROLE_LABEL[member.role] ?? "Thành viên"}
                </span>
              </div>
            ),
            isLeaf: true,
          }));

          channelNodes.push({
            key: `channel-${channel.id}`,
            title: (
              <div className={styles.treeChannel}>
                <span className={styles.treeChannelIcon}>
                  {channel.isPrivate ? <Lock size={14} /> : <Hash size={14} />}
                </span>
                <span className={styles.treeChannelName}>{channelName}</span>
                <span className={styles.treeBadge}>
                  {search ? matchedMembers.length : channel.memberCount}
                </span>
              </div>
            ),
            children: memberNodes,
          });
        }

        // Category không còn channel nào sau khi lọc → bỏ category.
        if (search && channelNodes.length === 0) continue;

        categories.push({
          key: `category-${category.id}`,
          title: (
            <div className={styles.treeCategory}>
              <Folder size={14} className={styles.treeCategoryIcon} />
              <span className={styles.treeCategoryName}>{category.name ?? "Danh mục"}</span>
              <span className={styles.treeBadge}>{channelNodes.length}</span>
            </div>
          ),
          children: channelNodes,
        });
      }

      return categories;
    }, [membersTree, treeSearch]);

    // Mở rộng mặc định: giữ lại các nhánh người dùng đang mở, mở thêm
    // nhánh mới xuất hiện (đặc biệt khi lọc bằng ô tìm kiếm).
    useEffect(() => {
      if (!treeData.length) {
        setExpandedKeys([]);
        return;
      }

      setExpandedKeys((prev) => {
        const valid = new Set<string>();
        for (const category of treeData) {
          valid.add(String(category.key));
          for (const channel of category.children ?? []) {
            valid.add(String(channel.key));
          }
        }

        const kept = prev.filter((key) => valid.has(key));
        const missing = [...valid].filter((key) => !kept.includes(key));

        return [...kept, ...missing];
      });
    }, [treeData]);

    // Thu gọn/mở rộng toàn bộ nhánh (category + channel) cùng lúc.
    const isAllExpanded = useMemo(() => {
      if (!treeData.length) return false;
      const totalBranches = treeData.reduce((sum, category) => {
        const channelCount = (category.children ?? []).length;
        return sum + 1 + channelCount;
      }, 0);
      return expandedKeys.length >= totalBranches;
    }, [treeData, expandedKeys]);

    const toggleExpandAll = () => {
      if (!treeData.length) return;

      if (isAllExpanded) {
        setExpandedKeys([]);
        return;
      }

      const next: string[] = [];
      for (const category of treeData) {
        next.push(String(category.key));
        for (const channel of category.children ?? []) {
          next.push(String(channel.key));
        }
      }
      setExpandedKeys(next);
    };

    const handleClick: MenuProps["onClick"] = ({ key }) => {
      setActiveKey(key);
    };

    const handleCancel = () => {
      setAvatarFile(null);
      setAvatarRemoved(false);
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
      setAvatarPreview(null);

      form.setFieldsValue({
        name: workspace?.name ?? workspaceName,
        description: workspace?.description ?? "",
        policy: workspace?.channelCreationPolicy ?? ChannelCreationPolicy.OWNER_ONLY,
      });

      setOpen(false);
      onClose?.();
    };

    const handleSubmit = async (values: WorkspaceSettingFormValues) => {
      const data: UpdateWorkspaceBodyType = {
        name: values.name.trim(),
        description: (values.description ?? "").trim(),
        policy: values.policy,
      };

      let uploadedAvatarUrl: string | undefined;

      if (avatarFile) {
        try {
          const formData = new FormData();
          formData.append("avatar", avatarFile);
          const res = await uploadAvatarMutation.mutateAsync(formData);
          uploadedAvatarUrl = res.data.data.url;
          setAvatarFile(null);
          setAvatarRemoved(false);
        } catch {
          // `http.ts` đã tự toast lỗi → không toast lần 2.
          return;
        }
      }

      if (uploadedAvatarUrl) {
        data.avatar = uploadedAvatarUrl;
      } else if (avatarRemoved) {
        data.avatar = "";
      }

      updateWorkspaceMutation.mutate(data, {
        onSuccess: () => {
          // Ảnh đã lên server → dọn preview cục bộ.
          if (previewUrlRef.current) {
            URL.revokeObjectURL(previewUrlRef.current);
            previewUrlRef.current = null;
          }
          setAvatarPreview(null);
          setAvatarRemoved(false);
        },
      });
    };

    /** User chọn file mới → tạo preview tức thời, chưa upload. */
    const handleAvatarSelect = (file: File) => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);

      const url = URL.createObjectURL(file);
      previewUrlRef.current = url;
      setAvatarPreview(url);
      setAvatarFile(file);
      // Chọn ảnh mới → huỷ yêu cầu xoá ảnh cũ.
      setAvatarRemoved(false);
    };

    /** User xoá ảnh → đánh dấu bằng cờ, server sẽ set `avatar = null`. */
    const handleAvatarRemove = () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
      setAvatarPreview(null);
      setAvatarFile(null);
      setAvatarRemoved(true);
    };

    const renderSettingForm = () => (
      <Form
        form={form}
        layout="vertical"
        className={styles.settingForm}
        onFinish={handleSubmit}
        requiredMark={false}
      >
        <div className={styles.avatarSection}>
          <h4 className={styles.avatarTitle}>Ảnh đại diện</h4>
          <AvatarUploader
            src={displayedAvatar}
            alt={workspace?.name ?? workspaceName}
            size={120}
            loading={uploadAvatarMutation.isLoading}
            onSelect={handleAvatarSelect}
            onRemove={handleAvatarRemove}
          />
        </div>

        <Form.Item
          label="Tên workspace"
          name="name"
          rules={[
            { required: true, message: "Tên workspace không được để trống" },
            { max: 255, message: "Tên workspace không được quá 255 ký tự" },
            {
              validator: (_, value: string) =>
                value?.trim()
                  ? Promise.resolve()
                  : Promise.reject(new Error("Tên workspace không được để trống")),
            },
          ]}
        >
          <Input placeholder="Nhập tên workspace" maxLength={255} />
        </Form.Item>

        <Form.Item
          label="Mô tả"
          name="description"
          rules={[{ max: 2000, message: "Mô tả không được quá 2000 ký tự" }]}
        >
          <Input.TextArea placeholder="Mô tả ngắn về workspace" rows={3} maxLength={2000} />
        </Form.Item>

        <Form.Item label="Ai là người có quyền tạo kênh" name="policy">
          <Select style={{ width: "100%" }} options={policyOptions} />
        </Form.Item>

        <div className={styles.formActions}>
          <Button onClick={handleCancel}>Hủy</Button>
          <Button
            type="primary"
            htmlType="submit"
            loading={uploadAvatarMutation.isLoading || updateWorkspaceMutation.isLoading}
          >
            Lưu thay đổi
          </Button>
        </div>
      </Form>
    );

    const renderMembersForm = () => {
      if (isTreeLoading && !membersTree) {
        return (
          <div className={styles.treeState}>
            <Spin size="large" />
            <span className={styles.treeStateText}>Đang tải danh sách thành viên...</span>
          </div>
        );
      }

      if (isTreeError) {
        return (
          <div className={styles.treeState}>
            <Empty description="Không tải được danh sách thành viên" />
            <Button
              onClick={() =>
                queryClient.invalidateQueries({ queryKey: ["workspaceMembersTree", workspaceId] })
              }
            >
              Thử lại
            </Button>
          </div>
        );
      }

      return (
        <div className={styles.membersPanel}>
          <div className={styles.membersHeader}>
            <div className={styles.membersTitleBlock}>
              <div className={styles.membersTitle}>
                <h3>Tổng thành viên theo kênh</h3>
              </div>
              <p className={styles.membersSubtitle}>
                Xem nhanh ai đang ở kênh nào. Bấm vào một danh mục để mở/đóng.
              </p>
            </div>

            <div className={styles.membersActions}>
              <span className={styles.treeBadge}>{membersTree?.totalChannels ?? 0} kênh</span>
              <Button
                type="text"
                size="small"
                icon={<Folder size={14} />}
                onClick={toggleExpandAll}
                disabled={treeData.length === 0}
              >
                {isAllExpanded ? "Thu gọn tất cả" : "Mở rộng tất cả"}
              </Button>
            </div>
          </div>

          <Input
            allowClear
            prefix={<Search size={16} />}
            placeholder="Tìm theo tên kênh hoặc tên thành viên"
            value={treeSearch}
            onChange={(e) => setTreeSearch(e.target.value)}
            className={styles.treeSearch}
          />

          {treeData.length === 0 ? (
            <div className={styles.treeState}>
              <Empty
                description={
                  treeSearch.trim()
                    ? `Không tìm thấy kết quả cho "${treeSearch.trim()}"`
                    : "Workspace chưa có kênh nào"
                }
              />
            </div>
          ) : (
            <div className={styles.treeWrapper}>
              <Tree
                showLine
                blockNode
                treeData={treeData}
                selectedKeys={selectedKeys}
                expandedKeys={expandedKeys}
                onSelect={(keys) => setSelectedKeys(keys as string[])}
                onExpand={(keys) => setExpandedKeys(keys as string[])}
              />
            </div>
          )}
        </div>
      );
    };

    const renderContent = () => {
      if (isLoading && !workspace) {
        return <div className={styles.placeholder}>Đang tải...</div>;
      }

      if (activeKey === MENU_KEY.SETTING) {
        return renderSettingForm();
      }

      if (activeKey === MENU_KEY.MEMBERS && isWorkspaceOwner) {
        return renderMembersForm();
      }

      if (activeKey === MENU_KEY.ADVANCED && isWorkspaceOwner) {
        return (
          <div className={styles.actionRow}>
            <div className={styles.actionInfo}>
              <h3 className={styles.actionTitle}>Đóng workspace</h3>
              <p className={styles.actionDesc}>
                Workspace cùng toàn bộ kênh bên trong sẽ bị đóng với mọi thành viên. Hành động này
                không thể hoàn tác từ giao diện.
              </p>
            </div>
            <Button danger type="primary" onClick={() => setCloseModalOpen(true)}>
              Đóng workspace
            </Button>
          </div>
        );
      }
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
            items={menuItems}
            selectedKeys={[activeKey]}
            onClick={handleClick}
            className={styles.menu}
          />

          <div className={styles.content}>{renderContent()}</div>
        </div>

        <Modal
          open={closeModalOpen}
          title={`Đóng workspace ${currentWorkspaceName}?`}
          okText="Đóng workspace"
          cancelText="Hủy"
          okButtonProps={{
            danger: true,
            disabled: confirmName.trim() !== currentWorkspaceName,
            loading: closeWorkspaceMutation.isLoading,
          }}
          onOk={() => closeWorkspaceMutation.mutateAsync()}
          onCancel={() => {
            setCloseModalOpen(false);
            setConfirmName("");
          }}
          destroyOnClose
        >
          <p className={styles.confirmDesc}>
            Workspace sẽ bị đóng với toàn bộ thành viên và các kênh bên trong. Nhập{" "}
            <strong>{currentWorkspaceName}</strong> để xác nhận.
          </p>
          <Input
            value={confirmName}
            onChange={(e) => setConfirmName(e.target.value)}
            placeholder={currentWorkspaceName}
            onPressEnter={() => {
              if (confirmName.trim() === currentWorkspaceName && !closeWorkspaceMutation.isLoading) {
                closeWorkspaceMutation.mutateAsync();
              }
            }}
          />
        </Modal>
      </Modal>
    );
  },
);

WorkspaceSettingsModal.displayName = "WorkspaceSettingsModal";

export default WorkspaceSettingsModal;
