import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import {
  ANA,
  ANA_AT_HOME,
  apiError,
  HOUSEHOLD,
  json,
  mockApi,
  NOT_LOGGED_IN,
  renderApp,
} from "../test/renderApp";

const DELETE_ME = "DELETE /api/users/me/";

function bodyOf(fetchMock: ReturnType<typeof mockApi>, key: string): unknown {
  const call = fetchMock.mock.calls.find(
    ([input, init]) => `${init?.method ?? "GET"} ${String(input)}` === key,
  );
  return call ? JSON.parse(String(call[1]?.body)) : undefined;
}

async function submitPassword(password: string) {
  const user = userEvent.setup();
  if (password) {
    await user.type(await screen.findByLabelText("Sua senha"), password);
  }
  await user.click(await screen.findByRole("button", { name: "Excluir minha conta" }));
}

describe("AccountPage", () => {
  it("opens from Conta in the header and shows name and e-mail", async () => {
    mockApi({
      "GET /api/session/": () => json(ANA_AT_HOME),
      "GET /api/households/7/": () => json(HOUSEHOLD),
    });
    renderApp("/casa");

    await userEvent.click(await screen.findByRole("link", { name: "Conta" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Sua conta" })).toBeInTheDocument();
    expect(screen.getByText("Ana")).toBeInTheDocument();
    expect(screen.getByText("ana@exemplo.com")).toBeInTheDocument();
  });

  it("is open to someone without a household", async () => {
    mockApi({ "GET /api/session/": () => json(ANA) });
    renderApp("/conta");

    expect(await screen.findByRole("heading", { name: "Excluir conta" })).toBeInTheDocument();
  });

  it("asks for the password before calling the API", async () => {
    const fetchMock = mockApi({ "GET /api/session/": () => json(ANA) });
    renderApp("/conta");

    await submitPassword("");

    const field = screen.getByLabelText("Sua senha");
    expect(field).toHaveAccessibleDescription("Digite sua senha.");
    expect(field).toHaveFocus();
    expect(bodyOf(fetchMock, DELETE_ME)).toBeUndefined();
  });

  it("clears the missing-password message as soon as the person types", async () => {
    mockApi({ "GET /api/session/": () => json(ANA) });
    renderApp("/conta");

    await submitPassword("");
    await userEvent.type(screen.getByLabelText("Sua senha"), "f");

    expect(screen.queryByText("Digite sua senha.")).not.toBeInTheDocument();
  });

  it("shows a wrong password on the field and keeps the account", async () => {
    mockApi({
      "GET /api/session/": () => json(ANA),
      [DELETE_ME]: () =>
        apiError(400, "VALIDATION_ERROR", "Confira os dados enviados.", {
          password: ["Senha incorreta."],
        }),
    });
    renderApp("/conta");

    await submitPassword("senha-errada");

    const field = screen.getByLabelText("Sua senha");
    await waitFor(() => expect(field).toHaveAccessibleDescription("Senha incorreta."));
    expect(field).toHaveFocus();
    expect(screen.getByRole("heading", { name: "Sua conta" })).toBeInTheDocument();
  });

  it("deletes the account and confirms it on a screen outside the session", async () => {
    let deleted = false;
    const fetchMock = mockApi({
      "GET /api/session/": () => (deleted ? NOT_LOGGED_IN() : json(ANA_AT_HOME)),
      [DELETE_ME]: () => {
        deleted = true;
        return new Response(null, { status: 204 });
      },
    });
    renderApp("/conta");

    await submitPassword("feijao-com-arroz-42");

    expect(await screen.findByRole("status")).toHaveTextContent("Sua conta foi excluída.");
    expect(screen.getByRole("heading", { name: "Conta excluída" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Criar conta" })).toHaveAttribute(
      "href",
      "/criar-conta",
    );
    expect(screen.queryByRole("link", { name: "Conta" })).not.toBeInTheDocument();
    expect(bodyOf(fetchMock, DELETE_ME)).toEqual({ password: "feijao-com-arroz-42" });
  });

  it("shows the error when the server cannot be reached", async () => {
    mockApi({
      "GET /api/session/": () => json(ANA),
      [DELETE_ME]: () => Promise.reject(new TypeError("Failed to fetch")),
    });
    renderApp("/conta");

    await submitPassword("feijao-com-arroz-42");

    expect(await screen.findByRole("alert")).toHaveTextContent("Sem conexão com o servidor.");
    expect(screen.getByRole("heading", { name: "Sua conta" })).toBeInTheDocument();
  });
});

describe("AccountDeletedPage", () => {
  it("is not reachable by typing its address", async () => {
    mockApi({ "GET /api/session/": NOT_LOGGED_IN });
    renderApp("/conta-excluida");

    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
    expect(screen.queryByText("Sua conta foi excluída.")).not.toBeInTheDocument();
  });
});
