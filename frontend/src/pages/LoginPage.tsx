import { useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router";

import { describeError } from "../api/client";
import { useLogIn } from "../auth/session";
import AuthLayout from "../components/AuthLayout";
import formStyles from "../components/Form.module.css";
import TextField from "../components/TextField";
import { useFocusFirstInvalid } from "../components/useFocusFirstInvalid";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const logIn = useLogIn();
  const location = useLocation();
  const { general, fields } = describeError(logIn.error);
  const formRef = useRef<HTMLFormElement>(null);
  useFocusFirstInvalid(formRef, logIn.error);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    logIn.mutate({ email, password });
  }

  return (
    <AuthLayout
      title="Entrar"
      footer={
        <>
          Ainda não tem conta?{" "}
          <Link to="/criar-conta" state={location.state}>
            Criar conta
          </Link>
        </>
      }
    >
      <form ref={formRef} className={formStyles.form} onSubmit={handleSubmit}>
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
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          errors={fields.password}
        />
        {general && (
          <p className={formStyles.alert} role="alert">
            {general}
          </p>
        )}
        <button className={formStyles.button} type="submit" disabled={logIn.isPending}>
          {logIn.isPending ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </AuthLayout>
  );
}
