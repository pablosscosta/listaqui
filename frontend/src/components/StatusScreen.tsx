import type { ReactNode } from "react";

import Logo from "./Logo";
import styles from "./StatusScreen.module.css";

type StatusScreenProps = {
  children: ReactNode;
};

/** Full-screen state shown before any page can render (checking the session, offline). */
export default function StatusScreen({ children }: StatusScreenProps) {
  return (
    <main className={styles.page}>
      <Logo className={styles.logo} />
      {children}
    </main>
  );
}
