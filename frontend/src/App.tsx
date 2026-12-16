import { useEffect, useState } from "react";

import { fetchServerStatus, type ServerStatus } from "./api/health";
import styles from "./App.module.css";
import Logo from "./components/Logo";

const STATUS_TEXT: Record<ServerStatus, string> = {
  checking: "Conferindo o servidor…",
  online: "Servidor no ar.",
  offline: "Sem conexão com o servidor.",
};

export default function App() {
  const [status, setStatus] = useState<ServerStatus>("checking");

  useEffect(() => {
    const controller = new AbortController();
    fetchServerStatus(controller.signal)
      .then(setStatus)
      .catch(() => undefined); // Aborted on unmount: nothing to update.
    return () => controller.abort();
  }, []);

  return (
    <main className={styles.page}>
      <Logo className={styles.logo} />
      <h1 className={styles.title}>Listaqui</h1>
      <p className={styles.tagline}>
        Lista de compras compartilhada pela casa, com lista do mês, lista de urgentes e aviso de
        quem vai comprar cada item.
      </p>
      <p className={styles.status} data-status={status} role="status">
        {STATUS_TEXT[status]}
      </p>
    </main>
  );
}
