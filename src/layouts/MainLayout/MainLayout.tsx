import { Layout } from "antd";
import { Outlet } from "react-router-dom";
import styles from "./MainLayout.module.scss";
import Header from "../../components/Header/Header";
import logo from "../../assets/image/chat.png";
import ListMenu from "./ListMenu";
import { useGlobalSocket } from "../../Hooks/global/useGlobalSocket";

const { Sider, Content } = Layout;

export default function MainLayout() {
  useGlobalSocket(); // 1 đầu mối duy nhất cho socket global (auth + membership + unread)

  return (
    <Layout className={styles.layout}>
      <Sider trigger={null} collapsible className={styles.sider} theme="dark" width={80}>
        <div className={styles.siderContent}>
          <div className={styles.logo}>
            <img src={logo} alt="logo" />
          </div>
        </div>
        <ListMenu />
      </Sider>
      <Layout>
        <Header />
        <Content className={styles.content}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
