# Listaqui

Lista de compras da casa, compartilhada: lista do mês + lista de urgentes, e o "Eu compro" → "Comprei" para ninguém comprar em dobro. PWA pensado para o celular. Escopo e critérios de aceite em `docs/ROADMAP.md`; decisões em `docs/adr/`; identidade em `docs/marca.md`.
Quadro: https://github.com/users/pablosscosta/projects/2 (dono pablosscosta, número 2)

## Stack
- `backend/`: Python 3.12, Django 6, Django REST Framework, SQLite (`DATABASE_URL` opcional). pytest + pytest-django + pytest-cov, Ruff.
- `frontend/`: React 19 + TypeScript strict + Vite, CSS Modules com tokens. Vitest + Testing Library, ESLint + Prettier. Node 24.
- Hospedagem: PythonAnywhere gratuito (ADR 0010). Não usa Netlify.

## Comandos
Backend (em `backend/`, com `.venv` ativo e `.env` copiado de `.env.example`):
- Instalar: `python -m venv .venv && .venv/bin/pip install -r requirements-dev.txt`
- Rodar: `python manage.py migrate && python manage.py runserver`
- Testes com cobertura: `pytest`
- Lint e formatação: `ruff check . && ruff format --check .`

Frontend (em `frontend/`):
- Instalar: `npm ci`
- Rodar (proxy de `/api` para o Django na 8000): `npm run dev`
- Testes com cobertura: `npm run coverage`
- Lint e formatação: `npm run lint && npm run format:check`
- Build (inclui checagem de tipos): `npm run build`

## Arquitetura
- O Django serve a API (`/api/...`) e o frontend compilado (`frontend/dist`) na mesma origem (ADR 0008). Rotas fora de `api/`, `admin/` e `static/` devolvem o `index.html`.
- Login por sessão do Django com CSRF, sem JWT (ADR 0003). Usuário customizado `accounts.User`: e-mail como login e `display_name`.
- DRF exige login por padrão, pagina listas e responde erros num formato único: `{"error": {"code", "message", "details"}}` (`core/exceptions.py`).
- Dados sempre filtrados pela casa do usuário logado; dado de outra casa responde 404 (ADR 0004).
- "Eu compro" é uma atualização condicional (`filter(status="pending").update(...)`); se nada mudou, 409 (ADR 0005).
- Lista sincronizada por consulta periódica de 10 s, sem tempo real (ADR 0006).

## Regras do projeto
- Mobile-first: toda tela começa pelo celular (320 px) e é conferida em 320, 768, 1024 e 1440 px; alvos de toque usam `--tap-target`.
- Toda cor, espaçamento e raio vem de `frontend/src/styles/tokens.css`; textos seguem o tom de `docs/marca.md`.
- Bibliotecas da arquitetura (React Router, TanStack Query, vite-plugin-pwa) entram com a primeira funcionalidade que as usa.
- Cobertura mínima de 70% nos dois lados, conferida no CI.
