import type { ReactNode } from "react";
import styles from "./MenuItem.module.scss";

interface MenuItemProps {
  icon: ReactNode;
  label: string;
  right?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

const MenuItemSetting = ({ icon, label, right, danger = false, disabled = false, onClick }: MenuItemProps) => {
  const hasRight = right != null;

  return (
    <div
      className={`${styles.menuItem} ${danger ? styles.dangerItem : ""}`}
      onClick={disabled ? undefined : onClick}
      aria-disabled={disabled}
      style={disabled ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
    >
      <div className={styles.menuLeft}>
        <span className={`${styles.menuIcon} ${danger ? styles.dangerIcon : ""}`}>{icon}</span>
        <span className={styles.menuLabel}>{label}</span>
      </div>
      {hasRight && <div className={styles.menuRight}>{right}</div>}
    </div>
  );
};

export default MenuItemSetting;
