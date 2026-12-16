import { useRef, useState, type FormEvent } from "react";

import { describeError } from "../api/client";
import { useCurrentUser } from "../auth/session";
import AppLayout from "../components/AppLayout";
import formStyles from "../components/Form.module.css";
import pageStyles from "../components/Page.module.css";
import TextField from "../components/TextField";
import { useFocusFirstInvalid } from "../components/useFocusFirstInvalid";
import { useCreateHousehold } from "../households/queries";

/** After sign-up: create the household. Joining one happens through the invite link. */
export default function WelcomePage() {
  const user = useCurrentUser();
  const [name, setName] = useState("");
  const create = useCreateHousehold();
  const { general, fields } = describeError(create.error);
  const formRef = useRef<HTMLFormElement>(null);
  useFocusFirstInvalid(formRef, create.error);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    create.mutate(name);
  }

  return (
    <AppLayout>
      <h1 className={pageStyles.title}>Olá, {user.display_name}.</h1>
      <section className={pageStyles.card} aria-labelledby="create-household">
        <h2 id="create-household" className={pageStyles.subtitle}>
          Criar casa
        </h2>
        <p className={pageStyles.text}>
          Depois de criar, chame quem mora com você pelo link de convite.
        </p>
        <form ref={formRef} className={formStyles.form} onSubmit={handleSubmit}>
          <TextField
            label="Nome da casa"
            name="name"
            autoComplete="off"
            hint="Ex.: Casa da Rua das Flores"
            maxLength={40}
            value={name}
            onChange={setName}
            errors={fields.name}
          />
          {general && (
            <p className={formStyles.alert} role="alert">
              {general}
            </p>
          )}
          <button className={formStyles.button} type="submit" disabled={create.isPending}>
            {create.isPending ? "Criando casa…" : "Criar casa"}
          </button>
        </form>
      </section>
      <p className={pageStyles.text}>
        Para entrar numa casa que já existe, abra o link de convite que alguém da casa mandou.
      </p>
    </AppLayout>
  );
}
