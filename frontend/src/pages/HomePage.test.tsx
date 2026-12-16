import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ANA, apiError, json, mockApi, NOT_LOGGED_IN, renderApp } from "../test/renderApp";

describe("HomePage", () => {
  it("logs out on the server and goes back to Entrar", async () => {
    const fetchMock = mockApi({
      "GET /api/session/": () => json(ANA),
      "DELETE /api/session/": () => new Response(null, { status: 204 }),
    });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Sair" }));

    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/session/",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("stays logged in and explains when logging out fails", async () => {
    mockApi({
      "GET /api/session/": () => json(ANA),
      "DELETE /api/session/": () =>
        apiError(403, "PERMISSION_DENIED", "Recarregue a página e tente de novo."),
    });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Sair" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Recarregue a página e tente de novo.",
    );
    expect(screen.getByRole("heading", { name: "Olá, Ana." })).toBeInTheDocument();
  });

  it("goes to Entrar when the session had already ended on the server", async () => {
    mockApi({ "GET /api/session/": () => json(ANA), "DELETE /api/session/": NOT_LOGGED_IN });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Sair" }));

    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
  });

  it("disables the button while logging out", async () => {
    mockApi({
      "GET /api/session/": () => json(ANA),
      "DELETE /api/session/": () => new Promise<Response>(() => undefined),
    });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Sair" }));

    expect(screen.getByRole("button", { name: "Saindo…" })).toBeDisabled();
  });
});
