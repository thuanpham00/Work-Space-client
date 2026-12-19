# Phase 4 - Client: UI đóng workspace

> Kết quả mong đợi: OWNER mở "Cài đặt workspace" thấy mục nguy hiểm "Đóng workspace", xác nhận bằng cách nhập đúng tên workspace, gọi API, nhận toast và được điều hướng về trang danh sách workspace.

---

## 1. Vị trí

`client/src/pages/Workspace/components/WorkspaceSettingsModal/WorkspaceSettingsModal.tsx` (mở từ nút Settings ở `SidebarWorkSpace`).

Điều kiện hiển thị: `workspace?.role === WorkspaceMemberRole.OWNER` (biến `isWorkspaceOwner` đã có ~dòng 110).

## 2. State & mutation

```tsx
const [closeModalOpen, setCloseModalOpen] = useState(false);
const [confirmName, setConfirmName] = useState("");
const workspaceName = workspace?.name ?? "";

const closeWorkspaceMutation = useMutation({
  mutationFn: () => workspaceAPI.closeWorkspace(workspaceId),
  onSuccess: () => {
    notification.success({
      message: `Đã đóng workspace ${workspaceName}`,
      placement: "topRight",
      duration: 4,
    });
    setCloseModalOpen(false);
    setConfirmName("");
    onClose?.();
    // Rời khỏi trang workspace đã đóng (tránh hiện màn 404 sau refetch).
    navigate("/workspaces"); // route danh sách workspace của project
  },
});
```

> Kiểm tra route danh sách workspace thực tế trong `App.tsx` / router trước khi viết `navigate(...)`.

## 3. UI trong tab "Cài đặt workspace"

Thêm block cảnh báo ở cuối form (chỉ khi owner), style giống row "Xóa kênh" của `ChannelSettingsModal`:

```tsx
{isWorkspaceOwner && (
  <div className={styles.dangerRow}>
    <div className={styles.dangerInfo}>
      <h3 className={styles.dangerTitle}>Đóng workspace</h3>
      <p className={styles.dangerDesc}>
        Workspace cùng toàn bộ kênh bên trong sẽ bị đóng với mọi thành viên. Hành động này
        không thể hoàn tác từ giao diện.
      </p>
    </div>
    <Button danger type="primary" onClick={() => setCloseModalOpen(true)}>
      Đóng workspace
    </Button>
  </div>
)}
```

## 4. Modal xác nhận

Khuôn theo modal "Xóa kênh" của `ChannelSettingsModal` (~dòng 237):

```tsx
<Modal
  open={closeModalOpen}
  title={`Đóng workspace ${workspaceName}?`}
  okText="Đóng workspace"
  cancelText="Hủy"
  okButtonProps={{
    danger: true,
    disabled: confirmName.trim() !== workspaceName,
    loading: closeWorkspaceMutation.isLoading,
  }}
  onOk={() => closeWorkspaceMutation.mutateAsync()}
  onCancel={() => {
    setCloseModalOpen(false);
    setConfirmName("");
  }}
  destroyOnClose
>
  <p>
    Workspace sẽ bị đóng với toàn bộ thành viên và các kênh bên trong. Nhập{" "}
    <strong>{workspaceName}</strong> để xác nhận.
  </p>
  <Input
    value={confirmName}
    onChange={(e) => setConfirmName(e.target.value)}
    placeholder={workspaceName}
    onPressEnter={() => {
      if (confirmName.trim() === workspaceName && !closeWorkspaceMutation.isLoading) {
        closeWorkspaceMutation.mutateAsync();
      }
    }}
  />
</Modal>
```

## 5. CSS

Thêm vào `WorkspaceSettingsModal.module.scss` (hoặc tái dùng class danger đã có ở `ChannelSettingsModal.module.scss` nếu style tương đương):

```scss
.dangerRow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px;
  border: 1px solid var(--color-danger-border);
  border-radius: 8px;
}

.dangerTitle {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 600;
}

.dangerDesc {
  margin: 0;
  font-size: 13px;
  opacity: 0.7;
}
```

## 6. Đồng bộ cache sau khi đóng

- Mutation thành công → invalidate `["workspaceList", accessToken]` (nếu hook này có `queryClient` trong component).
- Các tab khác đồng bộ qua socket `workspace_closed` (phase 3).
- Không cần tự xóa cache `["workspace", id]`: điều hướng đi làm component unmount.

## 7. Definition of done

- [ ] Chỉ OWNER thấy mục "Đóng workspace".
- [ ] Nút Đóng disabled tới khi nhập đúng tên workspace.
- [ ] Đóng thành công → toast, modal đóng, điều hướng về danh sách workspace.
- [ ] MEMBER không thấy mục này.
- [ ] `npx tsc --noEmit -p tsconfig.app.json` + eslint pass.
