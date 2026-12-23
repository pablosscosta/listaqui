import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import privacyHtml from "../privacidade/index.html?raw";
import { FEEDBACK_EMAIL, FEEDBACK_MAILTO } from "./feedback";

// The privacy notice at /privacidade/ (issue #13) is plain HTML, read here the way a visitor does.
const page = new DOMParser().parseFromString(privacyHtml, "text/html");

function section(name: string) {
  return within(screen.getByRole("region", { name }));
}

beforeEach(() => {
  document.body.innerHTML = page.body.innerHTML;
});

describe("privacy page", () => {
  it("answers what is kept, where, how to delete it and whom to ask", () => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Privacidade");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "O que fica guardado",
      "Cookies",
      "No seu celular",
      "Onde os dados ficam",
      "Sair da casa e excluir a conta",
      "Contato",
    ]);
  });

  it("lists each stored piece of data with its purpose", () => {
    const data = section("O que fica guardado");
    const terms = data.getAllByRole("term").map((term) => term.textContent);

    expect(terms).toEqual(["Nome", "E-mail", "Senha", "Casa", "Itens", "Endereço IP"]);
    for (const definition of data.getAllByRole("definition")) {
      expect(definition.textContent?.trim()).not.toBe("");
    }
    expect(data.getByText(/só como hash/)).toBeInTheDocument();
  });

  it("names the two cookies the app sets", () => {
    const cookies = section("Cookies");

    expect(
      cookies.getAllByRole("listitem").map((item) => item.querySelector("strong")?.textContent),
    ).toEqual(["sessionid", "csrftoken"]);
    expect(cookies.getByText(/90 dias/)).toBeInTheDocument();
  });

  it("explains the offline copy, the host and the backups", () => {
    expect(
      section("No seu celular").getByText(/apagada quando você sai da conta/),
    ).toBeInTheDocument();
    const where = section("Onde os dados ficam");
    expect(where.getByText(/PythonAnywhere/)).toHaveTextContent(
      "Ficam as sete últimas cópias diárias, as três últimas das publicações e até três feitas pelo responsável.",
    );
  });

  it("tells how to leave the household and delete the account, and what happens to the items", () => {
    const deleting = section("Sair da casa e excluir a conta");

    expect(deleting.getByText(/“Sair da casa”/)).toBeInTheDocument();
    expect(deleting.getByText(/“Excluir minha conta”/)).toBeInTheDocument();
    expect(deleting.getByText(/continuam na lista da casa, sem o seu nome/)).toBeInTheDocument();
    expect(deleting.getByText(/última pessoa da casa/)).toBeInTheDocument();
    expect(deleting.getByText(/substituída por uma cópia nova do mesmo tipo/)).toBeInTheDocument();
  });

  it("gives the feedback e-mail as contact and says the message stays outside the app", () => {
    const contact = section("Contato");

    expect(contact.getByRole("link", { name: FEEDBACK_EMAIL })).toHaveAttribute(
      "href",
      FEEDBACK_MAILTO,
    );
    expect(
      contact.getByText(/caixa de e-mail do responsável, no Gmail \(do Google\), fora do app/),
    ).toBeInTheDocument();
    expect(contact.queryByRole("link", { name: /GitHub/ })).not.toBeInTheDocument();
  });

  it("leads back to the app and to the presentation page", () => {
    const footer = within(screen.getByRole("contentinfo"));

    expect(footer.getByRole("link", { name: "Abrir o Listaqui" })).toHaveAttribute("href", "/");
    expect(footer.getByRole("link", { name: "Sobre o projeto" })).toHaveAttribute(
      "href",
      "/sobre/",
    );
  });

  it("loads no JavaScript", () => {
    expect(page.querySelectorAll("script")).toHaveLength(0);
  });
});
