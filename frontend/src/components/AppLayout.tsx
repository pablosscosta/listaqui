import type { ReactNode } from "react";
import { Link } from "react-router";

import { describeError } from "../api/client";
import { useLogOut } from "../auth/session";
import { FEEDBACK_EMAIL, FEEDBACK_MAILTO } from "../feedback";
import styles from "./AppLayout.module.css";
import formStyles from "./Form.module.css";
import Logo from "./Logo";

type AppLayoutProps = {
  children: ReactNode;
};

/**
 * Frame of the screens of a logged-in person: brand, "Conta", "Sair", the page and, at the end, the
 * feedback link (issue #15).
 */
export default function AppLayout({ children }: AppLayoutProps) {
  const logOut = useLogOut();
  const { general } = describeError(logOut.error);

  return (
    <div className={styles.page}>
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
      <main className={styles.content}>
        {general && (
          <p className={formStyles.alert} role="alert">
            {general}
          </p>
        )}
        {children}
      </main>
      <footer className={styles.footer}>
        <a className={styles.feedbackLink} href={FEEDBACK_MAILTO}>
          Enviar sugestão ou problema
        </a>
        <p className={styles.feedbackHint}>
          Abre o seu app de e-mail. Se não abrir, escreva para {FEEDBACK_EMAIL}.
        </p>
      </footer>
    </div>
  );
}
