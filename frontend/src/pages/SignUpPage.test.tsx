import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { apiError, json, mockApi, NOT_LOGGED_IN, renderApp } from "../test/renderApp";

const BIA = { id: 2, email: "bia@exemplo.com", display_name: "Bia", household: null };

async function fillAndSubmit() {
  await userEvent.type(await screen.findByLabelText("Nome"), "Bia");
  await userEvent.type(screen.getByLabelText("E-mail"), "bia@exemplo.com");
  await userEvent.type(screen.getByLabelText("Senha"), "feijao-com-arroz-42");
  await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));
}

describe("SignUpPage", () => {
  it("links to the privacy notice before the account is created", async () => {
    mockApi({ "GET /api/session/": NOT_LOGGED_IN });
    renderApp("/criar-conta");

    expect(await screen.findByRole("link", { name: "aviso de privacidade" })).toHaveAttribute(
      "href",
      "/privacidade/",
    );
  });

  it("creates the account, logs in and goes home", async () => {
    let signedUp = false;
    const fetchMock = mockApi({
      // Like the server: once the account exists, the session answers with it.
      "GET /api/session/": () => (signedUp ? json(BIA) : NOT_LOGGED_IN()),
      "POST /api/users/": () => {
        signedUp = true;
        return json(BIA, 201);
      },
    });
    renderApp("/criar-conta");

    await fillAndSubmit();

    expect(await screen.findByRole("heading", { name: "Olá, Bia." })).toBeInTheDocument();
    const [, init] = fetchMock.mock.calls.find(([, call]) => call?.method === "POST") ?? [];
    expect(JSON.parse(String(init?.body))).toEqual({
      display_name: "Bia",
      email: "bia@exemplo.com",
      password: "feijao-com-arroz-42",
    });
  });

  it("shows each error under its field", async () => {
    mockApi({
      "GET /api/session/": NOT_LOGGED_IN,
      "POST /api/users/": () =>
        apiError(400, "VALIDATION_ERROR", "Confira os dados enviados.", {
          email: ["Já existe uma conta com este e-mail."],
          password: ["Esta senha é muito comum.", "Esta senha é inteiramente numérica."],
        }),
    });
    renderApp("/criar-conta");

    await fillAndSubmit();

    const email = await screen.findByLabelText("E-mail");
    expect(email).toHaveAccessibleDescription("Já existe uma conta com este e-mail.");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Senha")).toHaveAccessibleDescription(
      "Pelo menos 8 caracteres, sem ser só números. Esta senha é muito comum. Esta senha é inteiramente numérica.",
    );
    expect(screen.getByLabelText("Nome")).not.toHaveAttribute("aria-invalid");
    expect(email).toHaveFocus();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows an unexpected server answer as a general message", async () => {
    mockApi({
      "GET /api/session/": NOT_LOGGED_IN,
      "POST /api/users/": () => new Response("<h1>Server Error</h1>", { status: 500 }),
    });
    renderApp("/criar-conta");

    await fillAndSubmit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "O servidor não respondeu como esperado. Tente de novo.",
    );
  });

  it("shows the CSRF message when the page is stale", async () => {
    mockApi({
      "GET /api/session/": NOT_LOGGED_IN,
      "POST /api/users/": () =>
        apiError(403, "PERMISSION_DENIED", "Recarregue a página e tente de novo."),
    });
    renderApp("/criar-conta");

    await fillAndSubmit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Recarregue a página e tente de novo.",
    );
  });

  it("disables the button while sending", async () => {
    mockApi({
      "GET /api/session/": NOT_LOGGED_IN,
      "POST /api/users/": () => new Promise<Response>(() => undefined),
    });
    renderApp("/criar-conta");

    await fillAndSubmit();

    expect(screen.getByRole("button", { name: "Criando conta…" })).toBeDisabled();
  });

  it("links back to Entrar", async () => {
    mockApi({ "GET /api/session/": NOT_LOGGED_IN });
    renderApp("/criar-conta");

    await userEvent.click(await screen.findByRole("link", { name: "Já tenho conta" }));

    expect(screen.getByRole("heading", { name: "Entrar" })).toBeInTheDocument();
  });
});
