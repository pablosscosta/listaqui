# Spec 0007: Revisão de segurança antes de abrir para testadores

- **Status:** implementada
- **Issue:** #11

## Objetivo
O app vai ser aberto para pessoas desconhecidas (contatos do LinkedIn). A auditoria do código inteiro não achou nada crítico, mas achou dois riscos altos: uma única conta consegue encher o disco do plano gratuito (512 MB) e derrubar o app para todo mundo, e o limite de tentativas de login vale menos do que parece, porque cada processo do servidor conta separado. Esta spec corrige esses dois e mais três ajustes baratos.

Deu certo quando:
- ninguém consegue criar mais de 500 itens numa casa nem fazer mais de 60 alterações por minuto;
- o limite de login é o mesmo seja qual for o processo que atende a requisição;
- o admin pode morar num caminho que não é o `/admin/`;
- as configurações de produção (cookies, HTTPS, HSTS) têm teste;
- o Dependabot abre PRs de atualização de dependências.

## Comportamento atual
- Só há limite de requisições no login e no cadastro (10/min por IP) e no convite (20/min por IP). Criar, editar, apagar, "Eu compro" e "Comprei" não têm limite.
- Não há teto de itens por casa.
- O limite é contado no cache padrão do Django, em memória de cada processo: com N processos, o limite real é N vezes maior, e zera a cada reload.
- O admin fica em `/admin/`.
- `test_settings.py` só testa as funções `env_*`, não as configurações de produção.

## Novo comportamento

### Limite de alterações por pessoa
- **Dado** uma pessoa logada **quando** faz a 61ª alteração (POST, PATCH, PUT ou DELETE na API) dentro de um minuto **então** recebe 429 com "Muitas tentativas. Espere um minuto e tente de novo." e o cabeçalho `Retry-After`.
- **Dado** uma pessoa logada **quando** lê a lista (GET) **então** nada é contado: a consulta a cada 10 s não gasta o limite.
- **Dado** duas pessoas da mesma casa **quando** uma atinge o limite **então** a outra continua alterando normalmente (a contagem é por pessoa).
- Login, cadastro e convite seguem com os limites por IP que já têm.

### Teto de itens por casa
- **Dado** uma casa com 500 itens (somando as duas listas e todos os estados) **quando** alguém adiciona outro **então** recebe 409 com "A casa chegou ao limite de 500 itens. Limpe os comprados para liberar espaço." e nada é criado.
- **Dado** uma casa no limite **quando** alguém usa "Limpar comprados" e depois adiciona um item **então** o item é criado.
- **Dado** uma casa no limite **quando** alguém edita, assume ou compra um item **então** tudo funciona como hoje: o teto vale só para criar.
- No app, a mensagem aparece no mesmo lugar onde já aparece a de item repetido.

### Contagem compartilhada entre processos
- **Dado** o servidor em produção com mais de um processo **quando** as tentativas de login chegam em processos diferentes **então** todas somam no mesmo contador. O cache passa a ser em arquivo (`FileBasedCache`), numa pasta definida por `DJANGO_CACHE_DIR` (padrão `backend/.cache/`, fora do git).

### Caminho do admin
- **Dado** `DJANGO_ADMIN_PATH=painel-xyz/` **quando** alguém abre `/painel-xyz/` **então** vê o login do admin; `/admin/` cai no app como qualquer outro endereço.
- **Dado** a variável vazia ou ausente **quando** alguém abre `/admin/` **então** vê o admin, como hoje.
- **Dado** um valor sem a barra final **quando** o Django inicia **então** recusa com um erro que diz como corrigir.

### Dependências
- `.github/dependabot.yml` com pip (`backend/`), npm (`frontend/`) e GitHub Actions, semanal.
- `npm audit fix` só no que não muda versão maior. O alerta do `vite-plugin-pwa` (glob e minimatch, só no build) fica, porque a correção sugerida voltaria o plugin para a 1.x.

## O que não pode mudar
- Isolamento entre casas: dado de outra casa responde 404.
- "Eu compro" continua atômico, com 409 quando outra pessoa assumiu antes.
- Formato de erro único `{"error": {"code", "message", "details"}}`.
- Login sem dizer se o e-mail existe.
- A consulta periódica de 10 s não é afetada pelo limite.

## Contrato
- Todas as rotas de escrita de `/api/items/...` e `/api/households/...`: podem responder 429 (`code: "THROTTLED"`).
- `POST /api/items/`: novo 409 (`code: "CONFLICT"`) quando a casa tem 500 itens.
- Novas variáveis no `.env.example`: `DJANGO_CACHE_DIR` e `DJANGO_ADMIN_PATH`.
- `check --deploy` silencia só os três avisos que não se aplicam ao PythonAnywhere (W008, W005, W021, explicados em `docs/deploy.md`), para que qualquer outro aviso apareça.

## Requisitos não funcionais
- Disco: com o teto, uma casa ocupa no máximo cerca de 200 KB de itens (500 × ~400 bytes).
- Segurança: o limite de login vale de verdade com vários processos.
- Nenhuma dependência nova.

## Critérios de aceite
- [ ] A 61ª alteração no mesmo minuto responde 429 com a mensagem padrão; leituras não contam; a contagem é por pessoa. Com teste.
- [ ] O 501º item de uma casa responde 409 com a mensagem do teto; depois de limpar comprados, cria. Com teste.
- [ ] O app mostra a mensagem do teto ao adicionar. Com teste.
- [ ] `CACHES` em produção usa `FileBasedCache` em `DJANGO_CACHE_DIR`; os testes usam cache em memória. Com teste das settings.
- [ ] `DJANGO_ADMIN_PATH` muda o caminho do admin e o endereço antigo cai no app; valor sem barra final é recusado. Com teste.
- [ ] Teste das settings de produção: com `DJANGO_DEBUG=false`, cookies Secure, `SECURE_PROXY_SSL_HEADER` e `SECURE_HSTS_SECONDS` lido da variável.
- [ ] `check --deploy` com as variáveis de produção e HSTS ligado: sem avisos.
- [ ] `.github/dependabot.yml` existe; `pip-audit` sem alertas; `npm audit --omit=dev` sem alertas.
- [ ] Lint, testes (cobertura de 70% ou mais nos dois lados) e build passam.

## Riscos aceitos (registrados, sem correção)
- **O cadastro diz se o e-mail já tem conta.** O login não diz. Esconder isso no cadastro exigiria confirmar por e-mail, e o app não envia e-mail. O limite de 10/min por IP reduz a varredura.
- **O cadastro não confirma o e-mail.** Pelo mesmo motivo. O app não manda nada para o endereço, então cadastrar o e-mail de outra pessoa não a afeta.

## Fora do escopo
Cada um virou uma issue no Backlog:
- CSP e `Permissions-Policy` (#18): segunda barreira contra XSS; precisa testar o service worker e a página `/sobre/`.
- Expiração do convite (#19): hoje o link vale até alguém renovar.
- Limite de login por e-mail, log das falhas de login e limite no login do admin (#17): o limite atual é só por IP.
- Teto de contas novas por IP por dia (#20): cada conta pode criar uma casa e 500 itens.
- Encerrar as sessões nos outros aparelhos (#21): a sessão dura 90 dias.
- Excluir a conta e sair da casa: já é a issue #12.

## Perguntas em aberto
- Os números estão bons? 60 alterações por minuto por pessoa e 500 itens por casa.
