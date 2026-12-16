# 0001. Reescrita no mesmo repositório

- **Status:** aceita
- **Data:** 2026-12-16

## Contexto
O projeto nasceu em 2025 como um MVP (Django + React) e foi engavetado. Na retomada, o onboarding encontrou: API sem autenticação nem dono dos dados, uma única casa global criada por migração, renovação de sessão quebrada, `SECRET_KEY` no código, nenhum teste, build do frontend falhando e `node_modules` versionado. O código tem ~20 arquivos.

## Decisão
Reconstruir a fundação do zero na branch `chore/fundacao`, no mesmo repositório, removendo o código antigo da árvore. O histórico do git é mantido. As funcionalidades voltam uma a uma pelo ROADMAP.

## Alternativas
- **Refatorar peça por peça:** quase tudo mudaria (modelo de dados, autenticação, tipagem, testes); o custo seria maior que reconstruir algo tão pequeno.
- **Repositório novo:** perderia a história de "ideia antiga retomada", que é parte do que o projeto mostra.

## Consequências
- O histórico mostra o antes e o depois, o que ajuda a contar a evolução numa entrevista.
- A `SECRET_KEY` antiga continua no histórico público; ela era só de desenvolvimento e não é usada em lugar nenhum.
- Até as funcionalidades voltarem, o app só exibe a tela inicial.
