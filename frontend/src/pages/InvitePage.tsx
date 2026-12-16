import { Link, useLocation, useNavigate, useParams } from "react-router";

import { ApiError, describeError } from "../api/client";
import type { User } from "../api/session";
import { useSession, type HouseholdMember } from "../auth/session";
import type { RedirectState } from "../auth/RouteGuards";
import AuthLayout from "../components/AuthLayout";
import formStyles from "../components/Form.module.css";
import pageStyles from "../components/Page.module.css";
import { useHousehold, useInvite, useJoinHousehold } from "../households/queries";

/** Where the invite link opens, for anyone: logged in or not, with a household or not. */
export default function InvitePage() {
  const { token = "" } = useParams();
  const invite = useInvite(token);
  const { data: user } = useSession();

  if (invite.isPending) {
    return (
      <AuthLayout title="Convite">
        <p className={pageStyles.text} role="status">
          Carregando o convite…
        </p>
      </AuthLayout>
    );
  }

  if (invite.isError) {
    const invalid = invite.error instanceof ApiError && invite.error.status === 404;
    return (
      <AuthLayout title="Convite">
        <div className={formStyles.form}>
          <p className={formStyles.alert} role="alert">
            {describeError(invite.error).general}
          </p>
          {invalid ? (
            <Link className={formStyles.secondaryLinkButton} to="/">
              Ir para o início
            </Link>
          ) : (
            <button className={formStyles.button} type="button" onClick={() => invite.refetch()}>
              Tentar de novo
            </button>
          )}
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={`Convite para a casa ${invite.data.household_name}`}>
      <InviteActions token={token} user={user ?? null} />
    </AuthLayout>
  );
}

type InviteActionsProps = {
  token: string;
  user: User | null;
};

function InviteActions({ token, user }: InviteActionsProps) {
  if (!user) {
    return <GuestActions />;
  }
  if (user.household) {
    return <AlreadyMember token={token} member={{ ...user, household: user.household }} />;
  }
  return <JoinAction token={token} user={user} />;
}

/** Without an account: create one or log in, then come back here. */
function GuestActions() {
  const location = useLocation();
  const state: RedirectState = { from: location.pathname };

  return (
    <div className={formStyles.form}>
      <p className={pageStyles.text}>Para entrar na casa, crie uma conta ou entre na sua.</p>
      <Link className={formStyles.linkButton} to="/criar-conta" state={state}>
        Criar conta
      </Link>
      <Link className={formStyles.secondaryLinkButton} to="/entrar" state={state}>
        Já tenho conta
      </Link>
    </div>
  );
}

function JoinAction({ token, user }: { token: string; user: User }) {
  const join = useJoinHousehold(token);
  const navigate = useNavigate();
  const { general } = describeError(join.error);

  function handleJoin() {
    join.mutate(undefined, { onSuccess: () => navigate("/", { replace: true }) });
  }

  return (
    <div className={formStyles.form}>
      <p className={pageStyles.text}>Você vai entrar como {user.display_name}.</p>
      {general && (
        <p className={formStyles.alert} role="alert">
          {general}
        </p>
      )}
      <button
        className={formStyles.button}
        type="button"
        onClick={handleJoin}
        disabled={join.isPending}
      >
        {join.isPending ? "Entrando na casa…" : "Entrar na casa"}
      </button>
    </div>
  );
}

/** One household per person in the MVP: no way to switch from here. */
function AlreadyMember({ token, member }: { token: string; member: HouseholdMember }) {
  const ownHousehold = useHousehold(member.household.id);

  if (ownHousehold.isPending) {
    return (
      <p className={pageStyles.text} role="status">
        Conferindo sua casa…
      </p>
    );
  }

  const sameHousehold = ownHousehold.data?.invite_token === token;
  return (
    <div className={formStyles.form}>
      <p className={pageStyles.text}>
        {sameHousehold
          ? "Você já faz parte desta casa."
          : `Você já faz parte da casa ${member.household.name}. Por enquanto, cada pessoa participa de uma casa só.`}
      </p>
      <Link className={formStyles.linkButton} to="/">
        Ir para minha casa
      </Link>
    </div>
  );
}
