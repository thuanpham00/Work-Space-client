# Phase 4 - Client: gắn tab "Link mời" + style

> Kết quả mong đợi: bấm menu "Link mời" (hoặc text "Cài đặt" trong `ChannelMemberModal`) hiện đúng section, UI khớp style các tab khác.

---

## 1. Gắn vào `ChannelSettingsModal`

`src/pages/Workspace/components/ChannelSettingsModal/ChannelSettingsModal.tsx`, trong `renderContent` (~dòng 148), thêm nhánh trước nhánh `advanced`:

```tsx
if (activeKey === "invite-link") {
  return <InviteLinkSettings />;
}
```

Import: `import InviteLinkSettings from "./section/InviteLinkSettings";`

> Menu item `invite-link` và `handleOpen("invite-link")` đã có từ trước - phase này chỉ nối content.

## 2. Style

`src/pages/Workspace/components/ChannelSettingsModal/ChannelSettingsModal.module.scss`, thêm nhóm style cho section (đồng bộ với form settings hiện có):

```scss
// === Tab Link mời ===
.sectionTitle {
  margin: 0;
  font-size: $font-body-size;
  font-weight: 600;
  color: var(--color-text);
}

.sectionDesc {
  margin: 4px 0 $spacing-md;
  font-size: $font-label-size;
  color: var(--color-text-secondary);
}

.linkSection {
  display: flex;
  flex-direction: column;
  gap: $spacing-md;
  max-width: 640px;
}

.linkBox {
  display: flex;
  align-items: center;
  gap: $spacing-sm;
}

.linkInput {
  flex: 1;
  min-width: 0;
}

.linkHint {
  font-size: $font-caption-size;
  color: var(--color-text-secondary);
}

.divider {
  height: 1px;
  background: var(--color-bg-secondary);
}

.createForm {
  display: flex;
  flex-direction: column;
  gap: $spacing-sm;
}

.createActions {
  display: flex;
  justify-content: flex-end;
}
```

## 3. Definition of done

- [ ] Menu "Link mời" hiện section (không còn placeholder).
- [ ] Text "Cài đặt" trong modal mời thành viên mở thẳng tab này.
- [ ] Tạo link thành công → input hiện link mới ngay (nhờ invalidate).
- [ ] Thu hồi → khối link hiện tại biến mất, form tạo mới vẫn còn.
- [ ] `npx tsc --noEmit -p tsconfig.app.json` + eslint pass.
