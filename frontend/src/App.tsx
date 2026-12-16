import { Navigate, Route, Routes } from "react-router";

import { GuestOnly, RequireAuth } from "./auth/RouteGuards";
import { useSession } from "./auth/session";
import formStyles from "./components/Form.module.css";
import StatusScreen from "./components/StatusScreen";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import SignUpPage from "./pages/SignUpPage";

export default function App() {
  const session = useSession();

  // Only blocks the screen until the first answer; later refetches keep the current page.
  if (session.data === undefined) {
    if (session.isError && !session.isFetching) {
      return (
        <StatusScreen>
          <p role="alert">Sem conexão com o servidor.</p>
          <button className={formStyles.button} type="button" onClick={() => session.refetch()}>
            Tentar de novo
          </button>
        </StatusScreen>
      );
    }
    return (
      <StatusScreen>
        <p role="status">Conferindo sua sessão…</p>
      </StatusScreen>
    );
  }

  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/entrar" element={<LoginPage />} />
        <Route path="/criar-conta" element={<SignUpPage />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route path="/" element={<HomePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
