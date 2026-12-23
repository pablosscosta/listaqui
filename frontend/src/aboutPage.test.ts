import { screen, within } from "@testing-library/react";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

import aboutHtml from "../sobre/index.html?raw";
import { FEEDBACK_EMAIL, FEEDBACK_MAILTO } from "./feedback";

// The presentation page at /sobre/ (spec 0006) is plain HTML: these tests read it the way a
// visitor and a link preview crawler do.
const SITE = "https://pablosscosta.pythonanywhere.com";
const REPO = "https://github.com/pablosscosta/listaqui";
const PUBLIC_DIR = resolve(import.meta.dirname, "../public");

const page = new DOMParser().parseFromString(aboutHtml, "text/html");

function meta(attribute: "name" | "property", key: string): string | null {
  return page.querySelector(`meta[${attribute}="${key}"]`)?.getAttribute("content") ?? null;
}

beforeEach(() => {
  document.body.innerHTML = page.body.innerHTML;
});

describe("about page", () => {
  it("tells the story in the order of the spec", () => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Listaqui");
    const sections = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(sections).toEqual([
      "O que o app faz",
      "Como usar",
      "Decisões técnicas",
      "Usar o Listaqui",
    ]);
  });

  it("shows each feature with a title, the app's screen being only an illustration", () => {
    const features = within(screen.getByRole("region", { name: "O que o app faz" }));

    expect(
      features.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(["Duas listas", "Eu compro", "Comprei", "Sem sinal"]);
    for (const shot of document.querySelectorAll(".shot")) {
      expect(shot).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("offers opening the app and creating an account at the top and at the end", () => {
    const open = screen.getAllByRole("link", { name: "Abrir o Listaqui" });
    const signUp = screen.getAllByRole("link", { name: "Criar conta" });

    expect(open.map((link) => link.getAttribute("href"))).toEqual(["/", "/"]);
    expect(signUp.map((link) => link.getAttribute("href"))).toEqual([
      "/criar-conta",
      "/criar-conta",
    ]);
    expect(within(screen.getByRole("banner")).getAllByRole("link")).toHaveLength(2);
  });

  it("explains the three steps to start using it", () => {
    const howTo = within(screen.getByRole("region", { name: "Como usar" }));
    expect(howTo.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Crie sua conta.",
      "Crie a casa.",
      "Mande o link de convite para quem mora com você.",
    ]);
  });

  it("tells testers the limits next to the final actions", () => {
    const limits = within(screen.getByRole("list", { name: "Antes de começar" }));

    expect(limits.getByText("Não há recuperação de senha por e-mail.")).toBeInTheDocument();
    expect(limits.getAllByRole("listitem")).toHaveLength(4);
  });

  it("plays the demo video at the top, silent, looping and with controls to pause it", () => {
    const video = within(screen.getByRole("banner")).getByLabelText(/Ana vê o item/);
    const source = video.querySelector("source");

    for (const attribute of ["autoplay", "muted", "loop", "playsinline", "controls"]) {
      expect(video).toHaveAttribute(attribute);
    }
    for (const url of [video.getAttribute("poster"), source?.getAttribute("src")]) {
      expect(url).toMatch(/^\/static\/demo\//);
      expect(existsSync(resolve(PUBLIC_DIR, `.${url ?? ""}`))).toBe(true);
    }
  });

  it("lists the stack and basic technical points, without citing ADRs", () => {
    const tech = within(screen.getByRole("region", { name: "Decisões técnicas" }));

    expect(tech.getByRole("list", { name: "Stack" })).toHaveTextContent("Django 6");
    expect(tech.getByText("Login com sessão e proteção contra CSRF.")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/ADR/);
    expect(tech.getByRole("link", { name: "Código no GitHub" })).toHaveAttribute("href", REPO);
  });

  it("offers sending a suggestion or problem by e-mail, with the address written out", () => {
    const start = within(screen.getByRole("region", { name: "Usar o Listaqui" }));

    expect(start.getByRole("link", { name: "Enviar sugestão ou problema" })).toHaveAttribute(
      "href",
      FEEDBACK_MAILTO,
    );
    expect(
      start.getByText(`Abre o seu app de e-mail. Se não abrir, escreva para ${FEEDBACK_EMAIL}.`),
    ).toBeInTheDocument();
  });

  it("links to the privacy notice at the end", () => {
    expect(
      within(screen.getByRole("contentinfo")).getByRole("link", { name: "Privacidade" }),
    ).toHaveAttribute("href", "/privacidade/");
  });

  it("loads no JavaScript", () => {
    expect(page.querySelectorAll("script")).toHaveLength(0);
  });
});

describe("about page link preview", () => {
  it("has its own address, title and description", () => {
    expect(meta("property", "og:url")).toBe(`${SITE}/sobre/`);
    expect(page.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      `${SITE}/sobre/`,
    );
    expect(meta("property", "og:title")).toBe("Listaqui: sobre o projeto");
    expect(meta("property", "og:description")).toBe(meta("name", "description"));
    expect(meta("name", "twitter:card")).toBe("summary_large_image");
  });

  it("reuses the app's preview image, with an absolute URL", () => {
    expect(meta("property", "og:image")).toBe(`${SITE}/static/og-image.png`);
    expect(existsSync(resolve(PUBLIC_DIR, "static/og-image.png"))).toBe(true);
    expect(meta("property", "og:image:alt")).not.toBe("");
  });
});
