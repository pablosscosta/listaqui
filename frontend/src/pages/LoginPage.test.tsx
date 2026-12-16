import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { ANA, apiError, json, mockApi, NOT_LOGGED_IN, renderApp } from "../test/renderApp";

async function fillAndSubmit(email = "ana@exemplo.com", password = "feijao-com-arroz-42") {
  await userEvent.type(await screen.findByLabelText("E-mail"), email);
  await userEvent.type(screen.getByLabelText("Senha"), password);
  await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
}

describe("LoginPage", () => {
  afterEach(() => {
    document.cookie = "csrftoken=; max-age=0";
  });

  it("logs in with the CSRF token from the cookie and goes home", async () => {
    document.cookie = "csrftoken=token-do-django";
    let loggedIn = false;
    const fetchMock = mockApi({
      // Like the server: after logging in, the session answers with the user.
      "GET /api/session/": () => (loggedIn ? json(ANA) : NOT_LOGGED_IN()),
      "POST /api/session/": () => {
        loggedIn = true;
        return json(ANA);
      },
    });
    renderApp("/entrar");

    await fillAndSubmit();

    expect(await screen.findByRole("heading", { name: "Olá, Ana." })).toBeInTheDocument();
    const [, init] = fetchMock.mock.calls.find(([, call]) => call?.method === "POST") ?? [];
    expect(init?.headers).toMatchObject({ "X-CSRFToken": "token-do-django" });
    expect(JSON.parse(String(init?.body))).toEqual({
      email: "ana@exemplo.com",
      password: "feijao-com-arroz-42",
    });
  });

  it("shows the server message when e-mail or password is wrong", async () => {
    mockApi({
      "GET /api/session/": NOT_LOGGED_IN,
      "POST /api/session/": () =>
        apiError(400, "VALIDATION_ERROR", "Confira os dados enviados.", {
          non_field_errors: ["E-mail ou senha incorretos."],
        }),
    });
    renderApp("/entrar");

    await fillAndSubmit("ana@exemplo.com", "senha-errada");

    expect(await screen.findByRole("alert")).toHaveTextContent("E-mail ou senha incorretos.");
    expect(screen.getByRole("heading", { name: "Entrar" })).toBeInTheDocument();
  });

  it("shows the limit message after too many attempts", async () => {
    mockApi({
      "GET /api/session/": NOT_LOGGED_IN,
      "POST /api/session/": () =>
        apiError(429, "THROTTLED", "Muitas tentativas. Espere um minuto e tente de novo."),
    });
    renderApp("/entrar");

    await fillAndSubmit();

    expect(await screen.findByRole("alert")).toHaveTextContent("Muitas tentativas.");
  });

  it("explains when there is no connection", async () => {
    mockApi({
      "GET /api/session/": NOT_LOGGED_IN,
      "POST /api/session/": () => Promise.reject(new TypeError("Failed to fetch")),
    });
    renderApp("/entrar");

    await fillAndSubmit();

    expect(await screen.findByRole("alert")).toHaveTextContent("Sem conexão com o servidor.");
  });

  it("disables the button while sending", async () => {
    mockApi({
      "GET /api/session/": NOT_LOGGED_IN,
      "POST /api/session/": () => new Promise<Response>(() => undefined),
    });
    renderApp("/entrar");

    await fillAndSubmit();

    expect(screen.getByRole("button", { name: "Entrando…" })).toBeDisabled();
  });

  it("links to Criar conta", async () => {
    mockApi({ "GET /api/session/": NOT_LOGGED_IN });
    renderApp("/entrar");

    await userEvent.click(await screen.findByRole("link", { name: "Criar conta" }));

    expect(screen.getByRole("heading", { name: "Criar conta" })).toBeInTheDocument();
  });
});
