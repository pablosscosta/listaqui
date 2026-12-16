# 0011. CSS próprio com tokens e identidade visual

- **Status:** aceita
- **Data:** 2026-12-16

## Contexto
São cinco telas, usadas no celular, e o produto precisa de identidade própria para parecer um produto, não um exercício. O guia completo está em [`docs/marca.md`](../marca.md).

## Decisão
- CSS próprio: tokens em `frontend/src/styles/tokens.css` (cores com papel, espaçamentos, raio, alvo de toque) e CSS Modules por componente. Sem biblioteca de componentes.
- Identidade "bilhete na geladeira": fundo papel, tinta escura, tomate para urgente e ação principal, mostarda para "vai comprar", folha para comprado. Todos os textos com contraste de pelo menos 4,5:1.
- Fonte Atkinson Hyperlegible (OFL), hospedada no próprio app via `@fontsource`, sem chamar o Google Fonts.
- Ícone: alfinete de mapa ("aqui") com um ✓, em SVG de uma cor só.

## Alternativas
- **Tailwind ou biblioteca de componentes:** aceleram telas grandes, mas para cinco telas adicionam dependência e tendem a deixar o app com cara genérica.
- **Fonte do Google Fonts por link:** requisição externa e falha sem conexão, ruim para o PWA.

## Consequências
- Toda cor e espaçamento vem dos tokens; valor solto no CSS é sinal de revisão.
- Estado nunca é indicado só por cor: cada estado do item também tem texto ("Ana vai comprar", riscado para comprado).
