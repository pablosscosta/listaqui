import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ANA, ANA_AT_HOME, apiError, HOUSEHOLD, json, mockApi, renderApp } from "../test/renderApp";

describe("WelcomePage", () => {
  it("creates the household and goes to its home", async () => {
    const fetchMock = mockApi({
      "GET /api/session/": () => json(ANA),
      "POST /api/households/": () => json(HOUSEHOLD, 201),
    });
    renderApp("/boas-vindas");

    expect(await screen.findByRole("heading", { name: "Olá, Ana." })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Nome da casa"), "Casa das Flores");
    await userEvent.click(screen.getByRole("button", { name: "Criar casa" }));

    expect(await screen.findByRole("heading", { name: "Casa das Flores" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/households/",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "Casa das Flores" }),
      }),
    );
  });

  it("shows the name error under the field and focuses it", async () => {
    mockApi({
      "GET /api/session/": () => json(ANA),
      "POST /api/households/": () =>
        apiError(400, "VALIDATION_ERROR", "Confira os dados enviados.", {
          name: ["Este campo não pode ser em branco."],
        }),
    });
    renderApp("/boas-vindas");

    await userEvent.type(await screen.findByLabelText("Nome da casa"), " ");
    await userEvent.click(screen.getByRole("button", { name: "Criar casa" }));

    const field = await screen.findByLabelText("Nome da casa");
    expect(await screen.findByText("Este campo não pode ser em branco.")).toBeInTheDocument();
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveFocus();
  });

  it("goes to the household joined meanwhile in another tab", async () => {
    let joinedElsewhere = false;
    mockApi({
      "GET /api/session/": () => json(joinedElsewhere ? ANA_AT_HOME : ANA),
      "POST /api/households/": () => {
        joinedElsewhere = true;
        return apiError(409, "CONFLICT", "Você já faz parte de uma casa.");
      },
    });
    renderApp("/boas-vindas");

    await userEvent.type(await screen.findByLabelText("Nome da casa"), "Outra");
    await userEvent.click(screen.getByRole("button", { name: "Criar casa" }));

    expect(await screen.findByRole("heading", { name: "Casa das Flores" })).toBeInTheDocument();
  });

  it("disables the button while creating", async () => {
    mockApi({
      "GET /api/session/": () => json(ANA),
      "POST /api/households/": () => new Promise<Response>(() => undefined),
    });
    renderApp("/boas-vindas");

    await userEvent.type(await screen.findByLabelText("Nome da casa"), "Casa");
    await userEvent.click(screen.getByRole("button", { name: "Criar casa" }));

    expect(screen.getByRole("button", { name: "Criando casa…" })).toBeDisabled();
  });

  it("explains how to join an existing household", async () => {
    mockApi({ "GET /api/session/": () => json(ANA) });
    renderApp("/boas-vindas");

    expect(
      await screen.findByText(/abra o link de convite que alguém da casa mandou/),
    ).toBeInTheDocument();
  });
});
