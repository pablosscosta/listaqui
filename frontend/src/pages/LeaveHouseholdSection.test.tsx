import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ANA, ANA_AT_HOME, apiError, HOUSEHOLD, json, mockApi, renderApp } from "../test/renderApp";

const LEAVE = "DELETE /api/households/7/members/me/";
const WARNING = "Você deixa de ver as listas desta casa. Para voltar, precisa de um convite novo.";
const LAST_ONE = "Você é a última pessoa da casa: as listas e o convite serão apagados.";

const LEFT = () => new Response(null, { status: 204 });

function mockHousehold(household = HOUSEHOLD, leave: () => Response = LEFT) {
  let left = false;
  return mockApi({
    // Like the server: once out, the session has no household.
    "GET /api/session/": () => json(left ? ANA : ANA_AT_HOME),
    "GET /api/households/7/": () => json(household),
    [LEAVE]: () => {
      const response = leave();
      left = true;
      return response;
    },
  });
}

async function startLeaving() {
  await userEvent.click(await screen.findByRole("button", { name: "Sair da casa" }));
}

function calls(fetchMock: ReturnType<typeof mockApi>, key: string): number {
  return fetchMock.mock.calls.filter(
    ([input, init]) => `${init?.method ?? "GET"} ${String(input)}` === key,
  ).length;
}

describe("Sair da casa", () => {
  it("asks for confirmation and can be cancelled", async () => {
    const fetchMock = mockHousehold();
    renderApp("/casa");

    await startLeaving();

    const warning = screen.getByText(WARNING);
    await waitFor(() => expect(warning).toHaveFocus());
    expect(screen.queryByText(LAST_ONE, { exact: false })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByText(WARNING)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Sair da casa" })).toHaveFocus());
    expect(calls(fetchMock, LEAVE)).toBe(0);
  });

  it("warns the last member that the household goes too", async () => {
    mockHousehold({ ...HOUSEHOLD, members: [{ id: 1, display_name: "Ana" }] });
    renderApp("/casa");

    await startLeaving();

    expect(screen.getByText(LAST_ONE, { exact: false })).toBeInTheDocument();
  });

  it("leaves and goes to Boas-vindas, still logged in", async () => {
    const fetchMock = mockHousehold();
    renderApp("/casa");

    await startLeaving();
    await userEvent.click(screen.getByRole("button", { name: "Sair da casa" }));

    expect(await screen.findByRole("heading", { name: "Olá, Ana." })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Criar casa" })).toBeInTheDocument();
    expect(calls(fetchMock, LEAVE)).toBe(1);
  });

  it("stays in the household and shows the error when leaving fails", async () => {
    mockHousehold(HOUSEHOLD, () => {
      throw new TypeError("Failed to fetch");
    });
    renderApp("/casa");

    await startLeaving();
    await userEvent.click(screen.getByRole("button", { name: "Sair da casa" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Sem conexão com o servidor.");
    expect(screen.getByRole("heading", { level: 1, name: "Casa das Flores" })).toBeInTheDocument();
  });

  it("checks the members again before warning, in case someone left meanwhile", async () => {
    let reads = 0;
    mockApi({
      "GET /api/session/": () => json(ANA_AT_HOME),
      "GET /api/households/7/": () => {
        reads += 1;
        return json(
          reads === 1 ? HOUSEHOLD : { ...HOUSEHOLD, members: [{ id: 1, display_name: "Ana" }] },
        );
      },
    });
    renderApp("/casa");

    await startLeaving();

    expect(await screen.findByText(LAST_ONE, { exact: false })).toBeInTheDocument();
  });

  it("goes to Boas-vindas when the person had already left in another tab", async () => {
    mockHousehold(HOUSEHOLD, () => apiError(404, "NOT_FOUND", "Casa não encontrada."));
    renderApp("/casa");

    await startLeaving();
    await userEvent.click(screen.getByRole("button", { name: "Sair da casa" }));

    expect(await screen.findByRole("heading", { name: "Olá, Ana." })).toBeInTheDocument();
  });
});
