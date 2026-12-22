import { useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router";

import { describeError } from "../api/client";
import { useSignUp } from "../auth/session";
import AuthLayout from "../components/AuthLayout";
import formStyles from "../components/Form.module.css";
import TextField from "../components/TextField";
import { useFocusFirstInvalid } from "../components/useFocusFirstInvalid";

export default function SignUpPage() {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const signUp = useSignUp();
  const location = useLocation();
  const { general, fields } = describeError(signUp.error);
  const formRef = useRef<HTMLFormElement>(null);
  useFocusFirstInvalid(formRef, signUp.error);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    signUp.mutate({ display_name: displayName, email, password });
  }

  return (
    <AuthLayout
      title="Criar conta"
      footer={
        <Link to="/entrar" state={location.state}>
          Já tenho conta
        </Link>
      }
    >
      <form ref={formRef} className={formStyles.form} onSubmit={handleSubmit}>
        <TextField
          label="Nome"
          name="display_name"
          autoComplete="nickname"
          hint="Aparece para a casa, como em “Ana vai comprar”."
          maxLength={40}
          value={displayName}
          onChange={setDisplayName}
          errors={fields.display_name}
        />
        <TextField
          label="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
          errors={fields.email}
        />
        <TextField
          label="Senha"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="Pelo menos 8 caracteres, sem ser só números."
          value={password}
          onChange={setPassword}
          errors={fields.password}
        />
        {general && (
          <p className={formStyles.alert} role="alert">
            {general}
          </p>
        )}
        <button className={formStyles.button} type="submit" disabled={signUp.isPending}>
          {signUp.isPending ? "Criando conta…" : "Criar conta"}
        </button>
        {/* A page outside the app (served by Django), so a plain link instead of a router Link. */}
        <p className={formStyles.hint}>
          O que o Listaqui guarda e como apagar: <a href="/privacidade/">aviso de privacidade</a>.
        </p>
      </form>
    </AuthLayout>
  );
}
