import type { ReactNode } from "react";
import { Link } from "react-router";

import { describeError } from "../api/client";
import { useLogOut } from "../auth/session";
import styles from "./AppLayout.module.css";
import formStyles from "./Form.module.css";
import Logo from "./Logo";

type AppLayoutProps = {
  children: ReactNode;
};

/** Frame of the screens of a logged-in person: brand, "Conta", "Sair" and the page below. */
export default function AppLayout({ children }: AppLayoutProps) {
  const logOut = useLogOut();
  const { general } = describeError(logOut.error);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <span className={styles.brand}>
          <Logo className={styles.logo} />
          Listaqui
        </span>
        <div className={styles.headerActions}>
          <Link className={styles.accountLink} to="/conta">
            Conta
          </Link>
          <button
            className={formStyles.secondaryButton}
            type="button"
            onClick={() => logOut.mutate()}
            disabled={logOut.isPending}
          >
            {logOut.isPending ? "Saindo…" : "Sair"}
          </button>
        </div>
      </header>
      {general && (
        <p className={formStyles.alert} role="alert">
          {general}
        </p>
      )}
      {children}
    </main>
  );
}
