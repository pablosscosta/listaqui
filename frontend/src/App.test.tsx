import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import App from "./App";

describe("App", () => {
  it("shows the product name and that the server is up", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));

    render(<App />);

    expect(screen.getByRole("heading", { name: "Listaqui" })).toBeInTheDocument();
    expect(await screen.findByText("Servidor no ar.")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/health/", expect.anything());
  });

  it("tells the user when the server answers with an error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 503 })));

    render(<App />);

    expect(await screen.findByText("Sem conexão com o servidor.")).toBeInTheDocument();
  });

  it("tells the user when there is no network", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    render(<App />);

    expect(await screen.findByText("Sem conexão com o servidor.")).toBeInTheDocument();
  });

  it("shows the checking state before the answer arrives", () => {
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(() => undefined)));

    render(<App />);

    expect(screen.getByRole("status")).toHaveTextContent("Conferindo o servidor…");
  });
});
