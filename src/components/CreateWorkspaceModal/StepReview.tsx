import { Form } from "antd";
import { Folder, Globe, Hash, Lock, Volume2 } from "lucide-react";
import AvatarFallback from "../AvatarFallback/AvatarFallback";
import { ChannelCreationPolicy } from "../../types/workspace.type";
import { ChannelType } from "../../types/channel.type";
import type { FormCreateWorkspace } from "./types";
import styles from "./StepReview.module.scss";

const policyLabel: Record<string, string> = {
  [ChannelCreationPolicy.OWNER_ONLY]: "Chỉ chủ workspace",
  [ChannelCreationPolicy.ALL_MEMBERS]: "Tất cả thành viên",
};

const channelTypeLabel: Record<string, string> = {
  [ChannelType.TEXT]: "Văn bản",
  [ChannelType.VOICE]: "Thoại",
};

export default function StepReview() {
  const form = Form.useFormInstance<FormCreateWorkspace>();
  /**
   * `preserve: true` → đọc toàn bộ store thay vì chỉ field đang mounted.
   * Cần vậy vì `avatarFile` được set bằng `setFieldValue` (không có Form.Item
   * tương ứng) nên không nằm trong danh sách `getFieldsValue()`.
   */
  const values = Form.useWatch([], { form, preserve: true }) as Partial<FormCreateWorkspace> | undefined;

  const name = values?.name?.trim() || "Workspace chưa có tên";
  const description = values?.description?.trim();
  const policy = values?.channelCreationPolicy ?? ChannelCreationPolicy.OWNER_ONLY;

  const channelName = values?.channelName?.trim();
  const channelDescription = values?.channelDescription?.trim();
  const channelType = values?.channelType ?? ChannelType.TEXT;
  const channelIsPrivate = Boolean(values?.channelIsPrivate);
  const ChannelIcon = channelType === ChannelType.VOICE ? Volume2 : Hash;

  const categoryName = values?.categoryName?.trim() || "Chung";

  const avatarPreview = values?.avatarPreview;
  const avatarFileName = values?.avatarFile?.name;

  return (
    <div className={styles.review}>
      <section className={styles.section}>
        <h4 className={styles.sectionTitle}>Workspace</h4>

        <div className={styles.card}>
          <AvatarFallback src={avatarPreview} alt={name} size={52} showStatus={false} />

          <div className={styles.cardBody}>
            <p className={styles.title}>{name}</p>
            <p className={description ? styles.description : styles.muted}>
              {description || "Chưa có mô tả"}
            </p>
          </div>

          <span className={styles.pill}>{policyLabel[policy] ?? policy}</span>
        </div>

        {avatarFileName && (
          <p className={styles.note}>Ảnh đại diện “{avatarFileName}” sẽ được tải lên khi bạn bấm “Tạo”.</p>
        )}
      </section>

      <section className={styles.section}>
        <h4 className={styles.sectionTitle}>Chủ đề</h4>

        <div className={styles.card}>
          <span className={styles.channelIcon}>
            <Folder size={18} />
          </span>

          <div className={styles.cardBody}>
            <p className={styles.title}>{categoryName}</p>
            <p className={styles.muted}>
              {channelName
                ? "Kênh mẫu sẽ được tạo trong chủ đề này."
                : "Chủ đề trống, bạn có thể thêm kênh sau."}
            </p>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <h4 className={styles.sectionTitle}>Kênh mẫu</h4>

        {channelName ? (
          <div className={styles.card}>
            <span className={styles.channelIcon}>
              <ChannelIcon size={18} />
            </span>

            <div className={styles.cardBody}>
              <p className={styles.title}>{channelName}</p>
              <p className={channelDescription ? styles.description : styles.muted}>
                {channelDescription || "Chưa có mô tả"}
              </p>

              <div className={styles.badges}>
                <span className={styles.badge}>{channelTypeLabel[channelType] ?? channelType}</span>
                <span className={styles.badge}>
                  {channelIsPrivate ? <Lock size={11} /> : <Globe size={11} />}
                  {channelIsPrivate ? "Riêng tư" : "Công khai"}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className={styles.emptyCard}>
            <p className={styles.title}>Không tạo kênh mẫu</p>
            <p className={styles.muted}>Workspace sẽ được tạo trống, bạn có thể thêm kênh sau.</p>
          </div>
        )}
      </section>
    </div>
  );
}
