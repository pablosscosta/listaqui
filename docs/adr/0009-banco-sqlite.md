# 0009. Banco SQLite

- **Status:** aceita
- **Data:** 2026-12-16

## Contexto
O app atende uma casa: poucas pessoas e poucas escritas por minuto. A hospedagem escolhida ([0010](0010-hospedagem-pythonanywhere.md)) tem disco persistente, mas contas gratuitas novas não têm MySQL nem PostgreSQL.

## Decisão
SQLite em `backend/db.sqlite3`, configurado por `DATABASE_URL` (`dj-database-url`); sem a variável, usa o SQLite local.

## Alternativas
- **PostgreSQL gratuito (Neon):** sem expiração e com 1 GB, mas é mais um serviço e uma conexão de rede a cada requisição, sem necessidade para o volume do app.
- **PostgreSQL do Render:** expira em 30 dias.

## Consequências
- Zero serviços extras e nenhuma latência de rede até o banco.
- Backup é copiar o arquivo; a rotina fica documentada no deploy.
- Migrar para PostgreSQL é trocar a `DATABASE_URL`; as regras de [0004](0004-modelo-de-dados.md) e [0005](0005-eu-compro-atomico.md) funcionam nos dois.
