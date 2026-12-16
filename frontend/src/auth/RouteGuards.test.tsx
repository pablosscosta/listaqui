import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";

import { useSession } from "./session";
import LoginPage from "../pages/LoginPage";
import { ANA, json, mockApi, NOT_LOGGED_IN, renderWithProviders } from "../test/renderApp";
import { GuestOnly, RequireAuth } from "./RouteGuards";

function Routed() {
  const { data } = useSession();
  if (data === undefined) {
    return null;
  }
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/entrar" element={<LoginPage />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route path="/" element={<h1>Início</h1>} />
        <Route path="/casa" element={<h1>Casa</h1>} />
      </Route>
    </Routes>
  );
}

describe("route guards", () => {
  it("brings the person back to the page they tried to open after logging in", async () => {
    mockApi({ "GET /api/session/": NOT_LOGGED_IN, "POST /api/session/": () => json(ANA) });
    renderWithProviders(<Routed />, "/casa?aba=membros");

    await userEvent.type(await screen.findByLabelText("E-mail"), "ana@exemplo.com");
    await userEvent.type(screen.getByLabelText("Senha"), "feijao-com-arroz-42");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("heading", { name: "Casa" })).toBeInTheDocument();
  });

  it("sends a logged-in person on Entrar to the home page", async () => {
    mockApi({ "GET /api/session/": () => json(ANA) });

    renderWithProviders(<Routed />, "/entrar");

    expect(await screen.findByRole("heading", { name: "Início" })).toBeInTheDocument();
  });
});
