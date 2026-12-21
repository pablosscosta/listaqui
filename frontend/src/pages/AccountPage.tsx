import { useId, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";

import { describeError } from "../api/client";
import { useCurrentUser, useDeleteAccount } from "../auth/session";
import AppLayout from "../components/AppLayout";
import formStyles from "../components/Form.module.css";
import pageStyles from "../components/Page.module.css";
import TextField from "../components/TextField";
import { useFocusFirstInvalid } from "../components/useFocusFirstInvalid";
import styles from "./AccountPage.module.css";

const PASSWORD_REQUIRED = "Digite sua senha.";

/** "Sua conta": who is logged in and how to delete the account for good (spec 0008). */
export default function AccountPage() {
  const user = useCurrentUser();
  const [password, setPassword] = useState("");
  const [missingPassword, setMissingPassword] = useState(false);
  const deletion = useDeleteAccount();
  const { general, fields } = describeError(deletion.error);
  const passwordErrors = missingPassword ? [PASSWORD_REQUIRED] : fields.password;
  const formRef = useRef<HTMLFormElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  useFocusFirstInvalid(formRef, deletion.error);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password === "") {
      setMissingPassword(true);
      passwordRef.current?.focus();
      return;
    }
    setMissingPassword(false);
    deletion.mutate(password);
  }

  return (
    <AppLayout>
      <Link className={pageStyles.back} to="/">
        Voltar
      </Link>
      <h1 className={pageStyles.title}>Sua conta</h1>
      <dl className={`${pageStyles.card} ${styles.details}`}>
        <dt>Nome</dt>
        <dd>{user.display_name}</dd>
        <dt>E-mail</dt>
        <dd>{user.email}</dd>
      </dl>
      <section className={pageStyles.card} aria-labelledby={titleId}>
        <h2 id={titleId} className={pageStyles.subtitle}>
          Excluir conta
        </h2>
        <p className={pageStyles.text}>
          Apaga seu nome, seu e-mail e sua senha. Os itens que você adicionou continuam na lista da
          casa, sem o seu nome. Não dá para desfazer.
        </p>
        <form ref={formRef} className={formStyles.form} onSubmit={handleSubmit} noValidate>
          <TextField
            label="Sua senha"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(value) => {
              setPassword(value);
              setMissingPassword(false);
            }}
            errors={passwordErrors}
            inputRef={passwordRef}
          />
          {general && (
            <p className={formStyles.alert} role="alert">
              {general}
            </p>
          )}
          <button className={formStyles.button} type="submit" disabled={deletion.isPending}>
            {deletion.isPending ? "Excluindo…" : "Excluir minha conta"}
          </button>
        </form>
      </section>
    </AppLayout>
  );
}
