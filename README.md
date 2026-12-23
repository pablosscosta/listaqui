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

**No ar:** https://pablosscosta.pythonanywhere.com · **Apresentação:** https://pablosscosta.pythonanywhere.com/sobre/ · **Privacidade:** https://pablosscosta.pythonanywhere.com/privacidade/

<p align="center">
  <img src="docs/assets/demo.gif" alt="Bruno adiciona Café na lista de urgentes pelo computador; no celular, Ana vê o item, toca em Eu compro e depois em Comprei, e cada passo aparece na tela do Bruno." width="960" />
</p>

## Demonstração

O vídeo acima mostra o "Eu compro" em dois aparelhos: Bruno adiciona "Café" nos urgentes, Ana assume o item no mercado e marca "Comprei", e Bruno acompanha cada passo. Os dados são fictícios (a casa "Apartamento 302", Ana e Bruno). A gravação é feita por script, a partir do app de verdade com um banco temporário ([`docs/demo/`](docs/demo/README.md)); a espera de até 10 s da atualização periódica foi cortada.

Para usar o app, crie uma conta em https://pablosscosta.pythonanywhere.com, crie a casa e convide alguém pelo link. Para rodar localmente, siga [Como rodar localmente](#como-rodar-localmente). O deploy está descrito em [`docs/deploy.md`](docs/deploy.md).

O Listaqui nasceu em 2025 como um MVP e foi reconstruído do zero, com testes, CI e decisões documentadas ([ADR 0001](docs/adr/0001-reescrita-no-mesmo-repositorio.md)).

## Funcionalidades

Já pronto:
- Criar conta com nome, e-mail e senha; entrar e sair. A sessão dura 90 dias e continua depois de recarregar ou fechar o app.
- Telas Entrar e Criar conta pensadas para o celular, com o erro de cada campo abaixo dele.
- Casa compartilhada: depois do cadastro, a pessoa cria a casa ou entra numa existente pelo link de convite. A tela da casa mostra os membros e gera um link novo, que invalida o anterior.
- Sair da casa e excluir a conta: quem sai continua logado e pode entrar em outra casa; excluir a conta pede a senha e apaga nome, e-mail e senha. Os itens "vai comprar" voltam a pendente, os outros itens ficam na lista sem o nome da pessoa e a última pessoa a sair apaga a casa.
- Listas Urgentes e Mensal em abas com contador: qualquer membro adiciona, edita (nome e observação), move de uma lista para a outra e remove itens, com confirmação antes de remover. Item repetido na mesma lista é avisado ("Café já está na lista."), sem diferenciar maiúsculas nem acentos ("cafe" conta como "Café"), e a regra também vale no banco.
- "Eu compro" → "Comprei": cada item mostra por escrito quem vai comprar ("Ana vai comprar") ou quem comprou (nome riscado e "Ana comprou"). Só uma pessoa assume cada item; quem tenta depois recebe "Ana já ficou com esse item." Só quem assumiu desiste ou marca "Comprei", e "Limpar comprados" tira os comprados da lista. A lista se atualiza a cada 10 s com o app aberto e ao voltar para ele.
- Uso no celular (PWA): o app pode ser instalado na tela inicial e, sem sinal, mostra a lista na última versão carregada, com o aviso "Sem conexão: mostrando a última versão." Uma ação tentada sem sinal avisa "Sem conexão: a mudança não foi salva." em vez de ficar carregando ([spec 0005](docs/specs/0005-uso-no-celular.md)).
- API com login obrigatório por padrão (401 sem login), proteção CSRF, limite de 10 tentativas de login por minuto e um formato único de erro em todos os endpoints.
- Operação em produção: cópia diária do banco feita pelo próprio app, restauração por comando, log de erros sem e-mails nem links de convite e lembrete mensal de renovação do app gratuito ([deploy](docs/deploy.md#rotina)).

### Sem conexão: o que dá e o que não dá
Sem sinal, o app **lê** a lista; ele não funciona por inteiro:
- só leitura: adicionar, "Eu compro" e as outras ações pedem conexão (editar sem sinal fica para depois do MVP, [ADR 0007](docs/adr/0007-pwa-com-leitura-offline.md));
- só a lista: a tela "Casa" pede conexão;
- é a última versão lida **naquele aparelho**: o que outro membro fez depois da queda do sinal não aparece;
- a lista precisa ter sido aberta com conexão antes; sair ou entrar na conta apaga a cópia guardada;
- o navegador pode apagar a cópia com pouco espaço no aparelho.

A instalação segue o padrão PWA: Chrome, Edge e Samsung Internet oferecem "Instalar app"; no iPhone, é "Adicionar à Tela de Início" no Safari.

## Tecnologias

| Parte | Escolha | Por quê |
|---|---|---|
| Backend | Python 3.12, Django 6, Django REST Framework | Autenticação, admin e ORM prontos; permite pôr as regras no banco ([ADR 0002](docs/adr/0002-stack.md)) |
| Login | Sessão do Django com CSRF | Mesma origem da API, sem a complexidade de JWT ([ADR 0003](docs/adr/0003-login-por-sessao.md)) |
| Banco | SQLite | Uma casa por instalação; troca para PostgreSQL só pela `DATABASE_URL` ([ADR 0009](docs/adr/0009-banco-sqlite.md)) |
| Frontend | React 19, TypeScript strict, Vite | Tipagem rígida e build rápido |
| PWA | vite-plugin-pwa (Workbox) | Service worker com o app em cache e a lista em "rede primeiro, cache se falhar" ([ADR 0007](docs/adr/0007-pwa-com-leitura-offline.md)) |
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

Abra http://localhost:5173. Para testar o build servido pelo Django, rode `npm run build` e abra http://localhost:8000. O service worker (instalação e uso sem sinal) só existe no build: teste em http://localhost:8000, numa janela normal do Chrome (a anônima não instala apps), com DevTools → Application e Network → Offline.

As variáveis de ambiente estão documentadas em [`backend/.env.example`](backend/.env.example).

## Testes

```bash
cd backend && .venv/bin/pytest            # testes + cobertura (falha abaixo de 70%)
cd frontend && npm run coverage           # testes + cobertura (falha abaixo de 70%)
```

- **Backend:** cadastro (e-mail repetido, senha fraca, campos inválidos), login e logout, sessão de 90 dias, 401 sem login, 403 sem CSRF, limite de tentativas (inclusive com `X-Forwarded-For` falso), casa (criar, entrar por convite, uma casa por pessoa, 404 para dados de outra casa, convite novo invalida o anterior, limite de 20 consultas de convite por minuto), usuário por e-mail, formato único de erro, entrega do frontend compilado (inclusive `sw.js` e `manifest.webmanifest` na raiz), leitura das variáveis de ambiente e "Eu compro", "Desistir", "Comprei" e "Limpar comprados" (409 para o segundo a assumir, só quem assumiu desiste ou compra, 404 para item de outra casa, conta apagada devolve os itens assumidos a pendente) e sair da casa e excluir a conta (404 para quem saiu, nome removido dos itens, casa vazia apagada, senha errada, limite de tentativas com senha, convite usado depois que a casa foi apagada), backup e restauração do banco (rotação por tipo, uma cópia por dia, trava entre processos, falha registrada sem derrubar a requisição, cópia corrompida recusada) e o log de erros (traceback dos 500 sem e-mail nem token de convite, 4xx fora do log).
- **Frontend:** telas Entrar, Criar conta, Boas-vindas, Convite e Casa (erros por campo, envio, sem conexão, copiar e compartilhar o convite), redirecionamento de quem não entrou ou ainda não tem casa, sair (inclusive com a sessão já encerrada) o cliente da API (token CSRF e respostas inesperadas) e as ações de compra na lista e no painel (conflito, sem conexão, foco depois da ação e atualização a cada 10 s sem perder o que foi digitado) as telas Sua conta e Sair da casa (confirmação, aviso de última pessoa, senha errada ou vazia, tela de conta excluída) e o uso sem sinal (lista da cópia com o aviso, aviso some quando o sinal volta, ações que avisam em vez de ficar paradas, cópia apagada ao sair, ao entrar e quando a sessão acaba).

O CI ([`.github/workflows/`](.github/workflows/)) roda lint, formatação, testes com cobertura e, no frontend, o build com checagem de tipos. Cada lado roda em push na `main` e em pull requests que alteram a pasta dele.

## Decisões e aprendizados

- **Reconstruir em vez de remendar.** O MVP de 2025 tinha a API aberta, uma casa global e a renovação de sessão quebrada. Com ~20 arquivos, reconstruir a fundação custava menos que refatorar ([ADR 0001](docs/adr/0001-reescrita-no-mesmo-repositorio.md)).
- **Sessão em vez de JWT.** O refresh token do MVP nunca renovava a sessão. Com frontend e API na mesma origem, a sessão do Django resolve o problema com menos código ([ADR 0003](docs/adr/0003-login-por-sessao.md)). O DRF só confere o CSRF de quem já entrou; aqui o login e o cadastro também são conferidos, para outro site não conseguir logar alguém numa conta dele ([spec 0001](docs/specs/0001-conta-e-sessao.md)).
- **Concorrência garantida no banco.** "Eu compro" é uma atualização condicional (`UPDATE ... WHERE status = 'pending'`): se outra pessoa assumiu o item antes, nada muda e a API responde 409 com o nome dela ([ADR 0005](docs/adr/0005-eu-compro-atomico.md), [spec 0004](docs/specs/0004-eu-compro.md)). O mesmo vale para entrar numa casa: duas requisições ao mesmo tempo não colocam a pessoa em duas casas ([spec 0002](docs/specs/0002-casa-compartilhada.md)).
- **Excluir a conta é apagar de verdade.** A linha do usuário sai do banco, em vez de ser anonimizada. Os itens ficam na lista da casa sem o nome, e a última pessoa a sair apaga a casa. A regra de saída fica num lugar só, usado pela tela e pelo admin ([ADR 0015](docs/adr/0015-excluir-conta-e-sair-da-casa.md)).
- **Isolamento sem revelar o que existe.** Casa de outra pessoa responde 404, igual a uma que não existe; o convite é um token de 128 bits e a consulta tem limite por IP, para não dar para testar tokens em massa ([spec 0002](docs/specs/0002-casa-compartilhada.md)).
- **Repetido sem acento, garantido no banco.** Quem escreve "cafe" com pressa recebe o aviso de que "Café" já está na lista. O `LOWER` do SQLite não trata acentos, então o item guarda uma chave normalizada (sem acento, em minúsculas) e a restrição única usa essa chave ([ADR 0012](docs/adr/0012-nome-do-item-sem-acento-e-sem-maiusculas.md)).
- **Saber quando a lista é antiga.** A resposta guardada pelo service worker parece uma resposta normal, e o `navigator.onLine` diz "online" quando o celular tem sinal mas os dados não passam. Por isso o service worker marca a cópia com um cabeçalho, e é ele que mostra o aviso. O TanStack Query também foi configurado para não pausar as requisições quando o navegador se diz offline: por padrão, uma ação ficaria "Adicionando…" em silêncio e iria sozinha muito depois ([spec 0005](docs/specs/0005-uso-no-celular.md)).
- **Hospedagem escolhida pelo uso real.** Um servidor que leva um minuto para acordar não serve para quem está no mercado; por isso o PythonAnywhere, sempre no ar ([ADR 0010](docs/adr/0010-hospedagem-pythonanywhere.md)).

- **O IP certo atrás do proxy.** No PythonAnywhere, o `REMOTE_ADDR` é o balanceador de carga e só o último item do `X-Forwarded-For` é confiável. Com `NUM_PROXIES=1`, o limite de tentativas de login segue o IP real de cada pessoa: com 0, uma pessoa bloquearia todas; com 2, um cabeçalho forjado zeraria a contagem ([deploy](docs/deploy.md#django_num_proxies1)).
- **Apresentação sem o peso do app.** A página `/sobre/` é uma segunda entrada do build, só HTML e CSS, no mesmo endereço do app: abre rápido, tem prévia de link própria e não passa pelo service worker ([ADR 0014](docs/adr/0014-pagina-sobre-separada-do-app.md)). O aviso de privacidade (`/privacidade/`) segue o mesmo modelo.
- **Backup sem tarefa agendada.** Contas gratuitas novas do PythonAnywhere não têm tarefa agendada. O próprio app faz a cópia diária na primeira requisição depois de 24 h, com a API de backup do SQLite, e cada tipo de cópia tem a sua rotação para caber nos 512 MiB ([ADR 0016](docs/adr/0016-backup-diario-feito-pelo-app.md)).
- **Build no CI, não no servidor.** O plano gratuito tem 512 MiB de disco e não tem Node. O GitHub Actions compila o frontend e o publica numa branch; o script de deploy só aceita o build feito do mesmo código que vai publicar ([ADR 0013](docs/adr/0013-build-do-frontend-no-ci.md)).

Todas as decisões estão em [`docs/adr/`](docs/adr/README.md).

## Próximos passos

O MVP e o lançamento estão completos. O que ficou para depois (editar sem conexão, notificações, mais de uma casa por pessoa, recuperação de senha, entre outros) está em "Fora do MVP" no [roadmap](docs/ROADMAP.md).

## Licença

[MIT](LICENSE).

## Autor

**Pablo Costa**

[![LinkedIn](https://img.shields.io/badge/LinkedIn-pablosilva013-0A66C2)](https://www.linkedin.com/in/pablosilva013)
[![GitHub](https://img.shields.io/badge/GitHub-pablosscosta-181717?logo=github&logoColor=white)](https://github.com/pablosscosta)
[![Portfólio](https://img.shields.io/badge/Portf%C3%B3lio-acessar-0F766E?logo=netlify&logoColor=white)](https://portfolio-pablosscosta.netlify.app/)
