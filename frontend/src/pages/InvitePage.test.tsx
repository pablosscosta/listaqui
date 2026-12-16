import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import {
  ANA,
  ANA_AT_HOME,
  apiError,
  HOUSE,
  HOUSEHOLD,
  json,
  mockApi,
  NOT_LOGGED_IN,
  renderApp,
} from "../test/renderApp";

const INVITE = { household_name: "Casa das Flores" };
const INVALID = "Este convite não vale mais. Peça um link novo para alguém da casa.";

describe("InvitePage", () => {
  it("lets someone without an account sign up and come back to join", async () => {
    // Like the server: the session follows sign-up and joining.
    let session: object | null = null;
    mockApi({
      "GET /api/session/": () => (session ? json(session) : NOT_LOGGED_IN()),
      "GET /api/invites/convite-123/": () => json(INVITE),
      "POST /api/users/": () => {
        session = { ...ANA, display_name: "Bia" };
        return json(session, 201);
      },
      "POST /api/invites/convite-123/members/": () => {
        session = { ...session, household: HOUSE };
        return json(HOUSEHOLD, 201);
      },
    });
    renderApp("/convite/convite-123");

    expect(
      await screen.findByRole("heading", { name: "Convite para a casa Casa das Flores" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Criar conta" }));
    await userEvent.type(await screen.findByLabelText("Nome"), "Bia");
    await userEvent.type(screen.getByLabelText("E-mail"), "bia@exemplo.com");
    await userEvent.type(screen.getByLabelText("Senha"), "feijao-com-arroz-42");
    await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(await screen.findByText("Você vai entrar como Bia.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Entrar na casa" }));

    expect(await screen.findByRole("link", { name: "Membros e convite" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Casa das Flores");
  });

  it("offers Já tenho conta, which also comes back to the invite", async () => {
    mockApi({
      "GET /api/session/": NOT_LOGGED_IN,
      "GET /api/invites/convite-123/": () => json(INVITE),
      "POST /api/session/": () => json(ANA),
    });
    renderApp("/convite/convite-123");

    await userEvent.click(await screen.findByRole("link", { name: "Já tenho conta" }));
    await userEvent.type(await screen.findByLabelText("E-mail"), "ana@exemplo.com");
    await userEvent.type(screen.getByLabelText("Senha"), "feijao-com-arroz-42");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("button", { name: "Entrar na casa" })).toBeInTheDocument();
  });

  it("explains an invalid or replaced invite", async () => {
    mockApi({
      "GET /api/session/": NOT_LOGGED_IN,
      "GET /api/invites/velho/": () => apiError(404, "NOT_FOUND", INVALID),
    });
    renderApp("/convite/velho");

    expect(await screen.findByRole("alert")).toHaveTextContent(INVALID);
    expect(screen.getByRole("link", { name: "Ir para o início" })).toBeInTheDocument();
  });

  it("shows that it is loading, then explains a network failure and tries again", async () => {
    let calls = 0;
    mockApi({
      "GET /api/session/": NOT_LOGGED_IN,
      "GET /api/invites/convite-123/": () =>
        calls++ === 0 ? Promise.reject(new TypeError("Failed to fetch")) : json(INVITE),
    });
    renderApp("/convite/convite-123");

    expect(await screen.findByText("Carregando o convite…")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("Sem conexão com o servidor.");
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(
      await screen.findByRole("heading", { name: "Convite para a casa Casa das Flores" }),
    ).toBeInTheDocument();
  });

  it("tells a member of another household that it is one household per person", async () => {
    mockApi({
      "GET /api/session/": () => json(ANA_AT_HOME),
      "GET /api/invites/outra/": () => json({ household_name: "Outra Casa" }),
      "GET /api/households/7/": () => json(HOUSEHOLD),
    });
    renderApp("/convite/outra");

    expect(
      await screen.findByText(
        "Você já faz parte da casa Casa das Flores. Por enquanto, cada pessoa participa de uma casa só.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Entrar na casa" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Ir para minha casa" }));

    expect(await screen.findByRole("link", { name: "Membros e convite" })).toBeInTheDocument();
  });

  it("tells a member opening the invite of their own household", async () => {
    mockApi({
      "GET /api/session/": () => json(ANA_AT_HOME),
      "GET /api/invites/convite-123/": () => json(INVITE),
      "GET /api/households/7/": () => json(HOUSEHOLD),
    });
    renderApp("/convite/convite-123");

    expect(await screen.findByText("Você já faz parte desta casa.")).toBeInTheDocument();
  });

  it("shows the conflict when joining fails because of another household", async () => {
    mockApi({
      "GET /api/session/": () => json(ANA),
      "GET /api/invites/convite-123/": () => json(INVITE),
      "POST /api/invites/convite-123/members/": () =>
        apiError(409, "CONFLICT", "Você já faz parte da casa Outra Casa."),
    });
    renderApp("/convite/convite-123");

    await userEvent.click(await screen.findByRole("button", { name: "Entrar na casa" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Você já faz parte da casa Outra Casa.",
    );
  });

  it("disables the button while joining", async () => {
    mockApi({
      "GET /api/session/": () => json(ANA),
      "GET /api/invites/convite-123/": () => json(INVITE),
      "POST /api/invites/convite-123/members/": () => new Promise<Response>(() => undefined),
    });
    renderApp("/convite/convite-123");

    await userEvent.click(await screen.findByRole("button", { name: "Entrar na casa" }));

    expect(screen.getByRole("button", { name: "Entrando na casa…" })).toBeDisabled();
  });
});
