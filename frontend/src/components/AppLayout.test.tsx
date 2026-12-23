import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FEEDBACK_EMAIL, FEEDBACK_MAILTO } from "../feedback";
import { ANA_AT_HOME, HOUSEHOLD, json, mockApi, NOT_LOGGED_IN, renderApp } from "../test/renderApp";

describe("AppLayout feedback link", () => {
  it("shows the e-mail link and the address on every screen after login", async () => {
    mockApi({
      "GET /api/session/": () => json(ANA_AT_HOME),
      "GET /api/households/7/": () => json(HOUSEHOLD),
    });
    renderApp("/conta");

    const footer = within(await screen.findByRole("contentinfo"));
    expect(footer.getByRole("link", { name: "Enviar sugestão ou problema" })).toHaveAttribute(
      "href",
      FEEDBACK_MAILTO,
    );
    expect(
      footer.getByText(`Abre o seu app de e-mail. Se não abrir, escreva para ${FEEDBACK_EMAIL}.`),
    ).toBeInTheDocument();
  });

  it("is not on the login screen", async () => {
    mockApi({ "GET /api/session/": NOT_LOGGED_IN });
    renderApp("/entrar");

    expect(await screen.findByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Enviar sugestão ou problema" }),
    ).not.toBeInTheDocument();
  });
});
