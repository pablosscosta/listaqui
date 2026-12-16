import { describeError } from "../api/client";
import { useCurrentUser, useLogOut } from "../auth/session";
import formStyles from "../components/Form.module.css";
import Logo from "../components/Logo";
import styles from "./HomePage.module.css";

/** Temporary home until the household and its lists exist (roadmap items 2 and 3). */
export default function HomePage() {
  const user = useCurrentUser();
  const logOut = useLogOut();
  const { general } = describeError(logOut.error);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <span className={styles.brand}>
          <Logo className={styles.logo} />
          Listaqui
        </span>
        <button
          className={formStyles.secondaryButton}
          type="button"
          onClick={() => logOut.mutate()}
          disabled={logOut.isPending}
        >
          {logOut.isPending ? "Saindo…" : "Sair"}
        </button>
      </header>
      {general && (
        <p className={formStyles.alert} role="alert">
          {general}
        </p>
      )}
      <h1 className={styles.title}>Olá, {user.display_name}.</h1>
      <p className={styles.text}>As listas da casa vão aparecer aqui.</p>
    </main>
  );
}
