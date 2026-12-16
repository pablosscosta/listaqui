<p align="center">
  <img src="frontend/public/static/favicon.svg" alt="" width="72" height="72" />
</p>

# Listaqui

**Lista de compras compartilhada pela casa, com lista do mês, lista de urgentes e aviso de quem vai comprar cada item.**

[![Backend](https://github.com/pablosscosta/listaqui/actions/workflows/backend.yml/badge.svg)](https://github.com/pablosscosta/listaqui/actions/workflows/backend.yml)
[![Frontend](https://github.com/pablosscosta/listaqui/actions/workflows/frontend.yml/badge.svg)](https://github.com/pablosscosta/listaqui/actions/workflows/frontend.yml)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)](LICENSE)
![Django 6](https://img.shields.io/badge/Django-6-092E20?logo=django&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)

> **Em reconstrução.** O Listaqui nasceu em 2025 como um MVP e está sendo reconstruído do zero, com testes, CI e decisões documentadas ([ADR 0001](docs/adr/0001-reescrita-no-mesmo-repositorio.md)). Por enquanto existe só a fundação; as funcionalidades voltam uma a uma pelo [roadmap](docs/ROADMAP.md).

## Demonstração

Ainda não há deploy. Para ver a tela inicial localmente, siga [Como rodar localmente](#como-rodar-localmente).

## Funcionalidades

Já pronto (fundação):
- Tela inicial com a identidade do produto, que confere se o servidor está no ar.
- API com login obrigatório por padrão e um formato único de erro em todos os endpoints.
- Usuário que entra por e-mail e tem um nome de exibição.

Em construção (MVP, ver [roadmap](docs/ROADMAP.md)):
- Conta e sessão que não cai ao recarregar.
- Casa compartilhada com link de convite.
- Lista do mês e lista de urgentes.
- "Eu compro" → "Comprei": todos veem quem vai comprar o quê.
- PWA para o celular, com a lista visível sem sinal.

## Tecnologias

| Parte | Escolha | Por quê |
|---|---|---|
| Backend | Python 3.12, Django 6, Django REST Framework | Autenticação, admin e ORM prontos; permite pôr as regras no banco ([ADR 0002](docs/adr/0002-stack.md)) |
| Login | Sessão do Django com CSRF | Mesma origem da API, sem a complexidade de JWT ([ADR 0003](docs/adr/0003-login-por-sessao.md)) |
| Banco | SQLite | Uma casa por instalação; troca para PostgreSQL só pela `DATABASE_URL` ([ADR 0009](docs/adr/0009-banco-sqlite.md)) |
| Frontend | React 19, TypeScript strict, Vite | Tipagem rígida e build rápido |
| Estilo | CSS Modules com tokens, Atkinson Hyperlegible | Identidade própria e leitura fácil no celular ([ADR 0011](docs/adr/0011-css-proprio-e-identidade-visual.md)) |
| Qualidade | pytest, Ruff, Vitest, Testing Library, ESLint, Prettier | Cobertura mínima de 70% nos dois lados, no CI |

## Arquitetura

```mermaid
flowchart LR
    Celular["Celular (PWA)"] -->|HTTPS, cookie de sessão| Django
    subgraph Django["Django (uma origem só)"]
        API["/api/ (DRF)"]
        SPA["Frontend compilado (WhiteNoise)"]
    end
    API --> DB[(SQLite)]
```

O Django serve a API e o frontend compilado no mesmo domínio, então o login por sessão funciona sem CORS ([ADR 0008](docs/adr/0008-frontend-servido-pelo-django.md)). Os dados de cada casa ficam isolados: toda consulta é filtrada pela casa de quem está logado ([ADR 0004](docs/adr/0004-modelo-de-dados.md)). A lista é atualizada por consulta periódica a cada 10 segundos, sem servidor de tempo real ([ADR 0006](docs/adr/0006-sincronizacao-por-consulta-periodica.md)).

## Como rodar localmente

Pré-requisitos: Python 3.12 e Node 24.

**Backend** (porta 8000):

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
cp .env.example .env
```

Preencha `DJANGO_SECRET_KEY` no `.env` (o arquivo explica como gerar) e rode:

```bash
.venv/bin/python manage.py migrate
.venv/bin/python manage.py runserver
```

**Frontend** (porta 5173, com proxy de `/api` para o Django), em outro terminal:

```bash
cd frontend
npm ci
npm run dev
```

Abra http://localhost:5173. Para testar o build servido pelo Django, rode `npm run build` e abra http://localhost:8000.

As variáveis de ambiente estão documentadas em [`backend/.env.example`](backend/.env.example).

## Testes

```bash
cd backend && .venv/bin/pytest            # testes + cobertura (falha abaixo de 70%)
cd frontend && npm run coverage           # testes + cobertura (falha abaixo de 70%)
```

- **Backend:** usuário por e-mail (normalização, unicidade, senha com hash), formato único de erro da API, rota de saúde, entrega do frontend compilado e leitura das variáveis de ambiente.
- **Frontend:** a tela inicial nos estados "conferindo", "no ar" e "sem conexão".

O CI ([`.github/workflows/`](.github/workflows/)) roda lint, formatação, testes com cobertura e, no frontend, o build com checagem de tipos. Cada lado roda em push na `main` e em pull requests que alteram a pasta dele.

## Decisões e aprendizados

- **Reconstruir em vez de remendar.** O MVP de 2025 tinha a API aberta, uma casa global e a renovação de sessão quebrada. Com ~20 arquivos, reconstruir a fundação custava menos que refatorar ([ADR 0001](docs/adr/0001-reescrita-no-mesmo-repositorio.md)).
- **Sessão em vez de JWT.** O refresh token do MVP nunca renovava a sessão. Com frontend e API na mesma origem, a sessão do Django resolve o problema com menos código ([ADR 0003](docs/adr/0003-login-por-sessao.md)).
- **Concorrência garantida no banco.** "Eu compro" vai ser uma atualização condicional: se outra pessoa assumiu o item antes, nada muda e a API responde 409 ([ADR 0005](docs/adr/0005-eu-compro-atomico.md)).
- **Hospedagem escolhida pelo uso real.** Um servidor que leva um minuto para acordar não serve para quem está no mercado; por isso o PythonAnywhere, sempre no ar ([ADR 0010](docs/adr/0010-hospedagem-pythonanywhere.md)).

Todas as decisões estão em [`docs/adr/`](docs/adr/README.md).

## Próximos passos

As cinco funcionalidades do MVP, depois o deploy. Detalhes e critérios de aceite no [roadmap](docs/ROADMAP.md).

## Licença

[MIT](LICENSE).

## Autor

**Pablo Costa**

[![LinkedIn](https://img.shields.io/badge/LinkedIn-pablosilva013-0A66C2)](https://www.linkedin.com/in/pablosilva013)
[![GitHub](https://img.shields.io/badge/GitHub-pablosscosta-181717?logo=github&logoColor=white)](https://github.com/pablosscosta)
[![Portfólio](https://img.shields.io/badge/Portf%C3%B3lio-acessar-0F766E?logo=netlify&logoColor=white)](https://portfolio-pablosscosta.netlify.app/)
