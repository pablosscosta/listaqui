# Spec 0001: Conta e sessão

- **Status:** implementada
- **Item do roadmap:** 1. Conta e sessão ([ADR 0003](../adr/0003-login-por-sessao.md))

## Objetivo
Quem mora na casa cria uma conta com nome, e-mail e senha, entra uma vez no celular e continua logado até sair. Base para os próximos itens: a casa (item 2) e o "Ana vai comprar" (item 4) dependem de saber quem é a pessoa.

Deu certo quando: dá para criar conta, entrar, recarregar a página ou fechar e reabrir o app sem perder o login, e sair; e qualquer endpoint protegido responde 401 no formato padrão para quem não entrou.

## Comportamento

### Criar conta
- **Dado** um e-mail ainda não usado **quando** a pessoa envia nome, e-mail e senha válidos **então** a conta é criada, a pessoa já fica logada e vai para a tela inicial.
- **Dado** um e-mail já cadastrado (em qualquer combinação de maiúsculas) **quando** tenta criar conta **então** 400 com "Já existe uma conta com este e-mail." no campo e-mail.
- **Dado** uma senha fraca (curta, comum, só números ou parecida com o e-mail/nome) **quando** tenta criar conta **então** 400 com as mensagens dos validadores do Django, em português, no campo senha.
- **Dado** nome vazio (ou só espaços), nome com mais de 40 caracteres ou e-mail inválido **quando** tenta criar conta **então** 400 com a mensagem no campo.

### Entrar
- **Dado** uma conta existente **quando** a pessoa envia e-mail (em qualquer combinação de maiúsculas) e senha corretos **então** entra e vai para a tela inicial.
- **Dado** senha errada ou e-mail inexistente **quando** tenta entrar **então** 400 com "E-mail ou senha incorretos." (mesma mensagem nos dois casos, para não revelar quais e-mails existem).
- **Dado** uma conta desativada pelo admin **quando** tenta entrar **então** a mesma resposta de credenciais incorretas.
- **Dado** 10 tentativas de entrar ou criar conta no mesmo minuto, do mesmo IP **quando** faz a 11ª **então** 429 com "Muitas tentativas. Espere um minuto e tente de novo.", mesmo que o cabeçalho `X-Forwarded-For` mude a cada tentativa (o IP vem de `REMOTE_ADDR` ou do proxy configurado em `DJANGO_NUM_PROXIES`).
- **Dado** uma senha com mais de 128 caracteres **quando** tenta entrar ou criar conta **então** 400 no campo senha (limita o custo do hash).

### Sessão
- **Dado** que a pessoa entrou **quando** recarrega a página, fecha e reabre o navegador ou o app **então** continua logada (cookie de sessão de 90 dias, não expira ao fechar o navegador).
- **Dado** que a pessoa entrou **quando** toca em "Sair" **então** a sessão é encerrada no servidor e ela volta para "Entrar"; recarregar não a loga de novo.
- **Dado** que a pessoa não entrou **quando** abre qualquer tela que não seja Entrar ou Criar conta **então** vai para "Entrar"; depois de entrar, volta para a tela que tentou abrir.
- **Dado** que a pessoa já entrou **quando** abre Entrar ou Criar conta **então** vai para a tela inicial.

### API sem login
- **Dado** uma requisição sem sessão **quando** chama qualquer endpoint protegido **então** 401 com `{"error": {"code": "NOT_AUTHENTICATED", "message": "Entre na sua conta para continuar.", "details": {}}}`.
- **Dado** uma requisição que altera dados sem o token CSRF **quando** chega à API **então** 403 com `PERMISSION_DENIED` e "Recarregue a página e tente de novo." (sem a mensagem técnica do Django).

## Contrato

Rotas com substantivos, sem verbos na URL: a conta é um recurso (`users`) e o login é a criação de uma sessão (`session`).

| Método e rota | Login | Entrada | Sucesso | Erros |
|---|---|---|---|---|
| `GET /api/session/` | não exige | — | 200 `{"id", "email", "display_name"}`; sempre grava o cookie `csrftoken` | 401 sem sessão |
| `POST /api/session/` | não exige | `{"email", "password"}` | 200 com o usuário; inicia a sessão | 400 dados faltando ou credenciais incorretas; 403 CSRF; 429 |
| `DELETE /api/session/` | exige | — | 204; encerra a sessão | 401; 403 CSRF |
| `POST /api/users/` | não exige | `{"display_name", "email", "password"}` | 201 com o usuário; já inicia a sessão | 400 por campo; 403 CSRF; 429 |

- O CSRF é conferido antes do login em toda requisição que altera dados: um `DELETE /api/session/` anônimo sem token recebe 403, não 401.
- Senha nunca sai na resposta. Erros seguem `core/exceptions.py`; os de campo ficam em `details.<campo>`, e o de credenciais em `details.non_field_errors`.
- O 401 vem de uma subclasse de `SessionAuthentication` que define `authenticate_header` (o DRF só responde 401 quando há esse cabeçalho; sem ele responde 403).
- O frontend chama `GET /api/session/` ao abrir: descobre quem está logado e recebe o cookie CSRF. Toda requisição que altera dados envia o cabeçalho `X-CSRFToken` lido do cookie.

### Telas
- **Entrar** (`/entrar`): e-mail, senha, botão "Entrar", link "Criar conta".
- **Criar conta** (`/criar-conta`): nome (com a dica "Aparece para a casa, como em “Ana vai comprar”."), e-mail, senha, botão "Criar conta", link "Já tenho conta".
- **Inicial** (`/`), provisória até o item 2: "Olá, Ana." e o botão "Sair".
- Estados: conferindo a sessão (tela neutra com o logo, sem piscar o formulário); enviando (botão desabilitado com "Entrando…"/"Criando conta…"); erro por campo abaixo do campo, ligado por `aria-describedby`; erro geral acima do botão ("Sem conexão com o servidor." quando a rede falha).
- Mobile-first em 320 px, conferido em 768, 1024 e 1440 px; campos e botões com altura `--tap-target`; `autocomplete` certo (`email`, `current-password`, `new-password`, `nickname`) para o gerenciador de senhas.

### Dependências novas (frontend)
- **React Router** (rotas e redirecionamento) e **TanStack Query** (a sessão vira a consulta `["session"]`; o mesmo cache servirá para a lista com atualização a cada 10 s no item 4). Previstas no [ADR 0002](../adr/0002-stack.md) para a primeira funcionalidade que as usa.

## Critérios de aceite
- [x] Criar conta com nome, e-mail e senha loga a pessoa; e-mail repetido, senha fraca e campos inválidos respondem 400 por campo.
- [x] Entrar com e-mail em qualquer caixa funciona; credenciais erradas respondem a mesma mensagem para e-mail inexistente e senha errada.
- [x] Sair encerra a sessão no servidor.
- [x] A sessão dura 90 dias e não expira ao fechar o navegador (teste confere `SESSION_EXPIRE_AT_BROWSER_CLOSE = False` e a validade do cookie).
- [x] Sem login, endpoint protegido responde 401 no formato padrão; sem CSRF, 403 no formato padrão.
- [x] Entrar e criar conta são limitados a 10 tentativas por minuto por IP (429).
- [x] Telas Entrar e Criar conta com erros por campo, estado de envio e de rede, testadas com Testing Library; rotas protegidas redirecionam.
- [x] Não muda: formato de erro, `GET /api/health/` público, rotas fora de `api/`, `admin/` e `static/` devolvendo o `index.html`.
- [x] Cobertura acima de 70% nos dois lados; lint, testes e build passando.

## Fora do escopo
- Recuperação de senha por e-mail e login social: fora do MVP ([ADR 0003](../adr/0003-login-por-sessao.md)).
- Editar nome, e-mail ou senha depois do cadastro: não está nos critérios do item 1.
- Confirmação de e-mail: exige serviço de e-mail.
- Botão "mostrar senha": melhoria de UX para depois.
- Casa e convite: item 2. Até lá, a tela inicial é provisória.

## Decisões (perguntas respondidas na aprovação)
1. **Rotas:** `/api/session/` + `/api/users/`, sem verbos na URL.
2. **Cadastro já loga:** sim, para não pedir o e-mail e a senha duas vezes.
3. **E-mail repetido no cadastro:** a mensagem revela que o e-mail existe; aceito para um app de casa, com o limite de tentativas. O login não revela.
4. **Limite de tentativas:** 10 por minuto por IP, no cache em memória do Django. Cada processo conta separado (com N processos, o limite real é 10 × N) e pessoas atrás do mesmo IP dividem o limite; suficiente contra força bruta simples. Um cache compartilhado (banco ou Redis) fica para quando fizer falta.
