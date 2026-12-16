import type { ReactNode } from "react";

import styles from "./AuthLayout.module.css";
import Logo from "./Logo";

type AuthLayoutProps = {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
};

/** Frame of the screens outside the household: "Entrar", "Criar conta" and the invite. */
export default function AuthLayout({ title, children, footer }: AuthLayoutProps) {
  return (
    <main className={styles.page}>
      <header className={styles.brand}>
        <Logo className={styles.logo} />
        <span className={styles.name}>Listaqui</span>
      </header>
      <section className={styles.card} aria-labelledby="auth-title">
        <h1 id="auth-title" className={styles.title}>
          {title}
        </h1>
        {children}
      </section>
      {footer && <p className={styles.footer}>{footer}</p>}
    </main>
  );
}
