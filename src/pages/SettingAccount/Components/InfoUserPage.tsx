/* eslint-disable @typescript-eslint/no-explicit-any */
import { App, Button, Col, DatePicker, Form, Input, Radio, Row } from "antd";
import { UserOutlined, MailOutlined, PhoneOutlined } from "@ant-design/icons";
import styles from "./InfoUserPage.module.scss";
import { useMutation, useQueryClient } from "react-query";
import { useEffect, useRef, useState } from "react";
import type { GenderType, UserType } from "../../../types/user.type";
import type { Dayjs } from "dayjs";
import type { UpdateUserBodyType } from "../../../types/auth.type";
import dayjs from "dayjs";
import { userAPI } from "../../../apis/user.api";
import type { SuccessResponse } from "../../../types/utils.type";
import { useUserStore } from "../../../store/userStore";
import AvatarUploader from "../../../components/AvatarUploader/AvatarUploader";

export default function InfoUserPage({ infoUser }: { infoUser: UserType }) {
  const { notification } = App.useApp();
  const token = useUserStore((state) => state.accessToken);
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const avatarUrl = Form.useWatch("avatar", form);
  const fullName = Form.useWatch("fullName", form);

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [avatarRemoved, setAvatarRemoved] = useState(false);

  useEffect(() => {
    if (infoUser) {
      form.setFieldsValue({
        fullName: infoUser.fullName,
        username: infoUser.username,
        email: infoUser.email,
        phone: infoUser.phone,
        bio: infoUser.bio,
        dateOfBirth: infoUser.dateOfBirth ? dayjs(infoUser.dateOfBirth) : null,
        gender: infoUser.gender || "MALE",
        avatar: infoUser.avatar || undefined,
      });
    }
  }, [form, infoUser]);

  // Dọn object URL khi unmount.
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const updateUser = useMutation({
    mutationFn: (data: UpdateUserBodyType) => userAPI.update(data),
  });

  const updateAvatar = useMutation({
    mutationFn: (formData: FormData) => userAPI.uploadAvatar(formData),
  });

  /** Ảnh đang hiển thị: preview cục bộ (nếu vừa chọn file) → ảnh đã lưu trên server. */
  const displayedAvatar = avatarRemoved ? null : (avatarPreview ?? avatarUrl ?? null);

  const onFinish = async (values: UserType) => {
    const valid = await form.validateFields();
    if (!valid) return;

    const data: UpdateUserBodyType = {
      fullName: values.fullName,
      phone: values.phone,
      dateOfBirth: (values.dateOfBirth as Dayjs)?.format("YYYY-MM-DD"),
      gender: values.gender as GenderType,
      bio: values.bio,
    };

    let uploadedAvatarUrl: string | undefined;

    if (avatarFile) {
      const formData = new FormData();
      formData.append("avatar", avatarFile);
      const res = await updateAvatar.mutateAsync(formData);
      uploadedAvatarUrl = res.data.data.url;
      form.setFieldValue("avatar", uploadedAvatarUrl);
      setAvatarFile(null);
      setAvatarRemoved(false);
    }

    if (uploadedAvatarUrl) {
      data.avatar = uploadedAvatarUrl;
    } else if (avatarRemoved) {
      // Xoá ảnh: server nhận `avatar: ""` → set `null` trong DB.
      data.avatar = "";
    } else if (values.avatar && values.avatar !== infoUser?.avatar) {
      data.avatar = values.avatar;
    }

    updateUser.mutate(data, {
      onSuccess: (response) => {
        notification.success({
          message: "Đã cập nhật thông tin",
          placement: "topRight",
          duration: 4,
        });

        const updatedUser = response.data.data.user;

        // Ảnh đã lên server → đồng bộ form field, bỏ trạng thái "chờ upload",
        // dọn object URL.
        form.setFieldValue("avatar", updatedUser.avatar || undefined);
        setAvatarFile(null);
        setAvatarRemoved(false);
        if (previewUrlRef.current) {
          URL.revokeObjectURL(previewUrlRef.current);
          previewUrlRef.current = null;
        }
        setAvatarPreview(null);

        queryClient.setQueryData<SuccessResponse<{ user: UserType }>>(["me", token], (old: any) => {
          if (!old) return old;
          return {
            ...old,
            data: {
              ...old.data,
              data: { user: updatedUser },
            },
          };
        });
      },
      onError: () => {
        notification.error({
          message: "Cập nhật thông tin thất bại",
          placement: "topRight",
          duration: 4,
        });
      },
    });
  };

  const handleReset = () => {
    if (!infoUser) return;

    form.setFieldsValue({
      fullName: infoUser?.fullName,
      username: infoUser?.username,
      email: infoUser?.email,
      phone: infoUser?.phone,
      bio: infoUser?.bio,
      dateOfBirth: infoUser?.dateOfBirth ? dayjs(infoUser.dateOfBirth) : null,
      gender: infoUser?.gender || "MALE",
      avatar: infoUser?.avatar || undefined,
    });

    // Bỏ ảnh đang chờ upload + dọn object URL.
    setAvatarFile(null);
    setAvatarRemoved(false);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setAvatarPreview(null);
  };

  const handleAvatarSelect = (file: File) => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);

    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setAvatarPreview(url);
    setAvatarFile(file);
    setAvatarRemoved(false);
  };

  const handleAvatarRemove = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setAvatarPreview(null);
    setAvatarFile(null);
    setAvatarRemoved(true);
  };

  return (
    <div className={styles.page}>
      <div className={styles.avatarColumn}>
        <h3>Ảnh đại diện</h3>
        <AvatarUploader
          src={displayedAvatar}
          alt={fullName || infoUser?.fullName || "Ảnh đại diện"}
          size={120}
          loading={updateAvatar.isLoading}
          onSelect={handleAvatarSelect}
          onRemove={handleAvatarRemove}
        />
      </div>

      <Form form={form} layout="vertical" className={styles.form} onFinish={onFinish}>
        <Row gutter={[16, 16]}>
          <Form.Item name="avatar" hidden>
            <Input />
          </Form.Item>

          <Col span={12}>
            <Form.Item label="Tên đăng nhập" name="username">
              <Input prefix={<UserOutlined />} disabled />
            </Form.Item>
          </Col>

          <Col span={12}>
            <Form.Item label="Họ và tên" name="fullName">
              <Input placeholder="Nhập họ và tên" />
            </Form.Item>
          </Col>

          <Col span={12}>
            <Form.Item label="Email" name="email">
              <Input prefix={<MailOutlined />} placeholder="example@email.com" disabled />
            </Form.Item>
          </Col>

          <Col span={12}>
            <Form.Item
              label="Số điện thoại"
              name="phone"
              rules={[
                {
                  pattern: /^[0-9]{10,11}$/,
                  message: "Số điện thoại không hợp lệ",
                },
              ]}
            >
              <Input prefix={<PhoneOutlined />} placeholder="0987654321" />
            </Form.Item>
          </Col>

          <Col span={12}>
            <Form.Item
              label="Ngày sinh"
              name="dateOfBirth"
              rules={[
                {
                  validator: (_, value) => {
                    if (value && value.isAfter(dayjs())) {
                      return Promise.reject(new Error("Ngày sinh không được lớn hơn ngày hiện tại"));
                    }
                    return Promise.resolve();
                  },
                },
              ]}
            >
              <DatePicker
                allowClear={false}
                placeholder="Chọn ngày sinh"
                format="DD/MM/YYYY"
                className="w-full!"
              />
            </Form.Item>
          </Col>

          <Col span={12}>
            <Form.Item name="gender" label="Giới tính">
              <Radio.Group>
                <Radio value="MALE">Nam</Radio>
                <Radio value="FEMALE">Nữ</Radio>
                <Radio value="OTHER">Khác</Radio>
              </Radio.Group>
            </Form.Item>
          </Col>

          <Col span={24}>
            <Form.Item label="Mô tả" name="bio">
              <Input.TextArea rows={3} maxLength={200} showCount placeholder="Giới thiệu ngắn về bạn" />
            </Form.Item>
          </Col>
        </Row>

        <div className={styles.actions}>
          <Button onClick={handleReset}>Hủy</Button>
          <Button type="primary" htmlType="submit" loading={updateAvatar.isLoading || updateUser.isLoading}>
            Lưu thay đổi
          </Button>
        </div>
      </Form>
    </div>
  );
}
