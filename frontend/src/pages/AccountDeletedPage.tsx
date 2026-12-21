import { useEffect } from "react";
import { Link, Navigate, useLocation } from "react-router";

import { useForgetSession, type AccountDeletedState } from "../auth/session";
import AuthLayout from "../components/AuthLayout";
import formStyles from "../components/Form.module.css";

/** Where the app goes after the account is deleted (spec 0008). It has no guard on purpose. */
export default function AccountDeletedPage() {
  const location = useLocation();
  const justDeleted = (location.state as AccountDeletedState)?.accountDeleted === true;
  const forgetSession = useForgetSession();

  useEffect(() => {
    if (justDeleted) {
      void forgetSession();
    }
  }, [justDeleted, forgetSession]);

  if (!justDeleted) {
    return <Navigate to="/" replace />;
  }

  return (
    <AuthLayout title="Conta excluída">
      <p className={formStyles.success} role="status">
        Sua conta foi excluída.
      </p>
      <div className={formStyles.actions}>
        <Link className={formStyles.linkButton} to="/criar-conta">
          Criar conta
        </Link>
        <Link className={formStyles.secondaryLinkButton} to="/entrar">
          Entrar
        </Link>
      </div>
    </AuthLayout>
  );
}
