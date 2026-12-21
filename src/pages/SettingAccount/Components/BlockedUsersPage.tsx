import { App, Button, List, Spin } from "antd";
import { UserX } from "lucide-react";
import { useMutation, useQuery } from "react-query";
import styles from "./BlockedUsersPage.module.scss";
import { friendApi } from "../../../apis/friend.api";
import type { BlockedUserResponse } from "../../../types/friend.type";
import AvatarFallback from "../../../components/AvatarFallback/AvatarFallback";

export default function BlockedUsersPage() {
  const { modal, notification } = App.useApp();

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["blockedUsers"],
    queryFn: () => friendApi.getBlockedUsers(),
    staleTime: 60 * 1000,
  });

  const blockedUsers = (data?.data?.data?.users ?? []) as BlockedUserResponse[];

  const unblockMutation = useMutation((userId: string) => friendApi.unblockUser(userId), {
    onSuccess: () => {
      notification.success({ message: "Đã bỏ chặn người dùng", placement: "topRight", duration: 4 });
    },
  });

  const confirmUnblock = (item: BlockedUserResponse) => {
    const name = item.fullName || item.username || "người dùng này";

    modal.confirm({
      title: `Bỏ chặn ${name}?`,
      content: "Hai bạn có thể nhắn tin lại và lịch sử chat vẫn còn nguyên.",
      okText: "Bỏ chặn",
      cancelText: "Huỷ",
      onOk: () => unblockMutation.mutateAsync(item.id),
    });
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h2 className={styles.title}>Danh sách chặn</h2>
      </div>

      {isLoading ? (
        <div className={styles.center}>
          <Spin />
        </div>
      ) : blockedUsers.length === 0 ? (
        <div className={styles.empty}>
          <div className={styles.emptyIcon}>
            <UserX size={48} strokeWidth={1.5} />
          </div>
          <span className={styles.emptyText}>Bạn chưa chặn ai</span>
        </div>
      ) : (
        <List
          loading={isFetching}
          dataSource={blockedUsers}
          className={styles.list}
          renderItem={(item) => (
            <List.Item
              key={item.id}
              actions={[
                <Button
                  key="unblock"
                  danger
                  size="small"
                  loading={unblockMutation.isLoading}
                  onClick={() => confirmUnblock(item)}
                >
                  Bỏ chặn
                </Button>,
              ]}
            >
              <List.Item.Meta
                avatar={
                  <AvatarFallback
                    src={item.avatar ?? undefined}
                    alt={item.username ?? ""}
                    size={40}
                    showStatus={false}
                  />
                }
                title={item.fullName || item.username || "Người dùng"}
                description={
                  <span className={styles.desc}>
                    <UserX size={13} />
                    Đã chặn lúc {new Date(item.blockedAt).toLocaleString("vi-VN")}
                  </span>
                }
              />
            </List.Item>
          )}
        />
      )}
    </div>
  );
}
