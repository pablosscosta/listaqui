import { Link } from "react-router";

import { describeError } from "../api/client";
import { useCurrentMember } from "../auth/session";
import AppLayout from "../components/AppLayout";
import formStyles from "../components/Form.module.css";
import pageStyles from "../components/Page.module.css";
import { useHousehold } from "../households/queries";
import styles from "./HouseholdPage.module.css";
import InviteLinkSection from "./InviteLinkSection";
import LeaveHouseholdSection from "./LeaveHouseholdSection";

/** The household: who is in it and the invite to bring someone else. */
export default function HouseholdPage() {
  const member = useCurrentMember();
  const household = useHousehold(member.household.id);

  return (
    <AppLayout>
      <Link className={pageStyles.back} to="/">
        Voltar
      </Link>
      <h1 className={pageStyles.title}>{household.data?.name ?? member.household.name}</h1>
      {household.isPending && (
        <p className={pageStyles.text} role="status">
          Carregando a casa…
        </p>
      )}
      {household.isError && (
        <>
          <p className={formStyles.alert} role="alert">
            {describeError(household.error).general}
          </p>
          <button
            className={formStyles.button}
            type="button"
            onClick={() => household.refetch()}
            disabled={household.isFetching}
          >
            Tentar de novo
          </button>
        </>
      )}
      {household.data && (
        <>
          <section className={pageStyles.card} aria-labelledby="members-title">
            <h2 id="members-title" className={pageStyles.subtitle}>
              Membros
            </h2>
            <ul className={styles.members}>
              {household.data.members.map((person) => (
                <li key={person.id}>
                  {person.display_name}
                  {person.id === member.id && " (você)"}
                </li>
              ))}
            </ul>
          </section>
          <InviteLinkSection household={household.data} />
          <LeaveHouseholdSection household={household.data} />
        </>
      )}
    </AppLayout>
  );
}
