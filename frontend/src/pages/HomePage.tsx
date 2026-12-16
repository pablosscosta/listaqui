import { Link } from "react-router";

import { useCurrentMember } from "../auth/session";
import AppLayout from "../components/AppLayout";
import formStyles from "../components/Form.module.css";
import pageStyles from "../components/Page.module.css";

/** Temporary home until the lists exist (roadmap item 3). */
export default function HomePage() {
  const member = useCurrentMember();

  return (
    <AppLayout>
      <h1 className={pageStyles.title}>{member.household.name}</h1>
      <p className={pageStyles.text}>
        Olá, {member.display_name}. As listas da casa vão aparecer aqui.
      </p>
      <Link className={formStyles.secondaryLinkButton} to="/casa">
        Membros e convite
      </Link>
    </AppLayout>
  );
}
