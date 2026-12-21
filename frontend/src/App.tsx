import { Navigate, Route, Routes } from "react-router";

import { GuestOnly, RequireAuth, RequireHousehold, RequireNoHousehold } from "./auth/RouteGuards";
import { useSession } from "./auth/session";
import formStyles from "./components/Form.module.css";
import StatusScreen from "./components/StatusScreen";
import AccountDeletedPage from "./pages/AccountDeletedPage";
import AccountPage from "./pages/AccountPage";
import HouseholdPage from "./pages/HouseholdPage";
import InvitePage from "./pages/InvitePage";
import ListsPage from "./pages/ListsPage";
import LoginPage from "./pages/LoginPage";
import SignUpPage from "./pages/SignUpPage";
import WelcomePage from "./pages/WelcomePage";

export default function App() {
  const session = useSession();

  // Only blocks the screen until the first answer; later refetches keep the current page.
  if (session.data === undefined) {
    if (session.isError && !session.isFetching) {
      return (
        <StatusScreen>
          <p className={formStyles.alert} role="alert">
            Sem conexão com o servidor.
          </p>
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
      <Route path="/convite/:token" element={<InvitePage />} />
      <Route path="/conta-excluida" element={<AccountDeletedPage />} />
      <Route element={<RequireAuth />}>
        <Route path="/conta" element={<AccountPage />} />
        <Route element={<RequireNoHousehold />}>
          <Route path="/boas-vindas" element={<WelcomePage />} />
        </Route>
        <Route element={<RequireHousehold />}>
          <Route path="/" element={<ListsPage />} />
          <Route path="/casa" element={<HouseholdPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
