# 0002. Stack: Django + DRF no backend, React + TypeScript no frontend

- **Status:** aceita
- **Data:** 2026-12-16

## Contexto
O código original já era Django + React, e o portfólio tem outros projetos na mesma stack, com regras, CI e padrões prontos. O diferencial deste projeto não é a linguagem, e sim o problema: dados compartilhados por uma casa, concorrência no "eu compro" e uso no celular.

## Decisão
- **Backend:** Python 3.12, Django 6, Django REST Framework; pytest + pytest-django + pytest-cov; Ruff.
- **Frontend:** React 19, TypeScript strict, Vite; Vitest + Testing Library; ESLint + Prettier.
- Bibliotecas da arquitetura entram junto com a primeira funcionalidade que as usa, não antes: React Router e TanStack Query (cache e atualização periódica da lista) e `vite-plugin-pwa` ([0007](0007-pwa-com-leitura-offline.md)).

## Alternativas
- **Backend pronto (Supabase/Firebase):** entregaria tempo real e login, mas esconderia a parte de engenharia que o projeto quer mostrar (modelo, permissões, regra de concorrência) e prenderia o app a um fornecedor.
- **Outra linguagem só para variar:** custo de aprendizado sem ganho para o problema.

## Consequências
- Menos risco e mesmo padrão dos outros projetos.
- O TypeScript fica na 6.x enquanto o `typescript-eslint` não suportar a 7.
