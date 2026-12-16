# Spec 0002: Casa compartilhada

- **Status:** implementada
- **Item do roadmap:** 2. Casa compartilhada ([ADR 0004](../adr/0004-modelo-de-dados.md))

## Objetivo
Quem divide uma casa precisa de um lugar comum onde as listas (item 3) vão morar. Depois do cadastro, a pessoa cria a casa ou entra numa existente pelo link de convite que alguém da casa mandou (WhatsApp, por exemplo). Ninguém de fora vê ou altera os dados da casa.

Deu certo quando: duas pessoas, cada uma com sua conta, estão na mesma casa e veem os mesmos membros; uma terceira, de outra casa, recebe 404 ao tentar ler ou alterar essa casa; e gerar um novo convite faz o link antigo parar de funcionar.

## Comportamento

### Criar a casa
- **Dado** uma pessoa logada sem casa **quando** envia um nome de casa válido (1 a 40 caracteres, sem contar espaços nas pontas) **então** a casa é criada com um convite novo, a pessoa vira membro e vai para a tela inicial.
- **Dado** um nome vazio, só espaços ou com mais de 40 caracteres **quando** tenta criar **então** 400 com a mensagem no campo `name`.
- **Dado** uma pessoa que já está numa casa **quando** tenta criar outra **então** 409 "Você já faz parte de uma casa." e nada é criado (vale também para dois envios simultâneos: a casa extra não fica órfã).

### Entrar por convite
- **Dado** um link de convite válido **quando** qualquer pessoa o abre, logada ou não **então** vê "Convite para a casa <nome>".
- **Dado** que a pessoa não está logada **quando** abre o convite **então** vê "Criar conta" e "Já tenho conta"; depois de criar a conta ou entrar, volta ao convite.
- **Dado** uma pessoa logada sem casa **quando** toca em "Entrar na casa" **então** vira membro e vai para a tela inicial.
- **Dado** um convite inexistente ou substituído por um novo **quando** é aberto ou usado **então** 404 e a tela mostra "Este convite não vale mais. Peça um link novo para alguém da casa."
- **Dado** uma pessoa que já está numa casa **quando** abre o convite de outra **então** a tela mostra "Você já faz parte da casa <sua casa>. Por enquanto, cada pessoa participa de uma casa só." e um botão para a sua casa; se tentar entrar pela API, 409 com essa mensagem e nada muda. (Decisão do MVP: uma casa por pessoa, [ADR 0004](../adr/0004-modelo-de-dados.md); trocar de casa fica fora do escopo.)
- **Dado** uma pessoa que já está na própria casa do convite **quando** o abre **então** a tela mostra "Você já faz parte desta casa." e o botão para a casa; pela API, entrar de novo responde 200 sem mudar nada.
- **Dado** 20 consultas ou usos de convite no mesmo minuto, do mesmo IP **quando** faz a 21ª **então** 429 com a mensagem padrão de excesso de tentativas (impede testar tokens em massa).

### Tela da casa
- **Dado** um membro **quando** abre a tela da casa **então** vê o nome da casa, os membros pelo nome de exibição (o seu com "(você)") e o link de convite com "Copiar link" e "Compartilhar" (este só aparece onde o navegador permite compartilhar).
- **Dado** um membro **quando** toca em "Gerar novo convite" **então** o link muda, a tela avisa "Link novo gerado. O anterior não funciona mais." e o link antigo passa a responder 404. Qualquer membro pode gerar (não existe dono da casa no modelo).
- **Dado** dois membros da mesma casa **quando** cada um lê a casa **então** os dois recebem os mesmos dados.

### Isolamento
- **Dado** uma pessoa de outra casa ou sem casa **quando** lê a casa ou gera convite dela pelo id **então** 404 `NOT_FOUND` no formato padrão, igual a um id que não existe (não revela que a casa existe), e o convite não muda.

### Navegação
- **Dado** uma pessoa logada sem casa **quando** abre a tela inicial ou a da casa **então** vai para "Boas-vindas".
- **Dado** uma pessoa com casa **quando** abre "Boas-vindas" **então** vai para a tela inicial.

## Contrato

### Modelo (ADR 0004, sem mudança)
- `Household`: `name` (até 40), `invite_token` (único, `secrets.token_urlsafe(16)`, 128 bits), `created_at`.
- `User.household`: chave estrangeira opcional, `on_delete=SET_NULL` (apagar a casa pelo admin não apaga as contas).

### API
| Método e rota | Login | Entrada | Sucesso | Erros |
|---|---|---|---|---|
| `GET /api/session/` | exige | — | 200 com o campo novo `household`: `{"id", "name"}` ou `null` | 401 |
| `POST /api/households/` | exige | `{"name"}` | 201 com a casa | 400; 409 já tem casa |
| `GET /api/households/{id}/` | exige, membro | — | 200 `{"id", "name", "invite_token", "members": [{"id", "display_name"}]}` | 404 |
| `POST /api/households/{id}/invite/` | exige, membro | — | 201 com a casa e o `invite_token` novo | 404 |
| `GET /api/invites/{token}/` | não exige | — | 200 `{"household_name"}` | 404; 429 |
| `POST /api/invites/{token}/members/` | exige | — | 201 com a casa (200 se já era membro dela) | 404; 409 já está em outra casa; 429 |

- O campo novo em `GET/POST /api/session/` e `POST /api/users/` é a única mudança no contrato do item 1 (só acrescenta).
- Membros aparecem só pelo nome de exibição; o e-mail dos outros não sai na API.
- Entrar na casa e criar casa são uma atualização condicional (`filter(household__isnull=True).update(...)`) dentro de uma transação: quem chegar ao mesmo tempo por dois caminhos entra numa casa só.
- O token só aparece para membros (`GET /api/households/{id}/`); a consulta pública do convite devolve só o nome da casa.

### Telas
- **Boas-vindas** (`/boas-vindas`): "Olá, Ana.", o botão "Sair" e o formulário "Criar casa" (campo "Nome da casa", dica "Ex.: Casa da Rua das Flores"). Abaixo: "Para entrar numa casa que já existe, abra o link de convite que alguém da casa mandou."
- **Convite** (`/convite/:token`): pública. Estados descritos em "Entrar por convite".
- **Inicial** (`/`), provisória até o item 3: nome da casa, "Olá, Ana. As listas da casa vão aparecer aqui.", link "Membros e convite" e o botão "Sair".
- **Casa** (`/casa`): nome, membros, link de convite (copiar, compartilhar, gerar novo) e "Voltar".
- Estados: carregando, erro de rede com "Tentar de novo", botão desabilitado enquanto envia, confirmação de "Link copiado." anunciada (`role="status"`). Mobile-first em 320 px, conferido em 768, 1024 e 1440 px; alvos com `--tap-target`.

## Critérios de aceite
- [x] Criar casa com nome válido torna a pessoa membro; nome inválido responde 400 no campo; quem já tem casa recebe 409.
- [x] Convite válido mostra o nome da casa a qualquer pessoa; quem não tem conta cria a conta e volta ao convite; quem não tem casa entra nela.
- [x] Convite inválido ou substituído responde 404; quem já está em outra casa recebe 409 e continua na sua.
- [x] Os membros da mesma casa recebem os mesmos dados; pessoa de outra casa recebe 404 ao ler a casa ou gerar convite, e o convite não muda.
- [x] Gerar novo convite invalida o anterior.
- [x] Consultar e usar convite é limitado a 20 por minuto por IP (429).
- [x] Telas Boas-vindas, Convite e Casa testadas com Testing Library, incluindo erros e redirecionamentos.
- [x] Não muda: formato de erro, login, cadastro e sessão do item 1 (só ganham o campo `household`), rotas fora de `api/`, `admin/` e `static/` devolvendo o `index.html`.
- [x] Cobertura acima de 70% nos dois lados; lint, testes e build passando.

## Fora do escopo
- Sair da casa ou trocar de casa: o MVP tem uma casa por pessoa; até lá, o admin do Django resolve.
- Renomear a casa e remover membros: não estão nos critérios do item 2.
- Colar o código do convite num campo: o link basta para o caso de uso (convite mandado por mensagem).
- Validade por tempo do convite: gerar um novo já invalida o antigo.
- Listas: item 3.

## Decisões (perguntas respondidas na aprovação)
1. **Comparação do token:** busca pelo índice único (`invite_token=token`) com o limite de 20 por minuto, sem `compare_digest`. Com 128 bits aleatórios, medir o tempo da busca no banco pela rede não ajuda a adivinhar o token. A alternativa (link com o id da casa e `secrets.compare_digest` só no segredo) deixaria o link mais complexo sem ganho prático.
2. **Quem gera novo convite:** qualquer membro; não existe dono no modelo.
3. **Quem já tem casa e abre convite de outra:** vê a mensagem e o botão para a própria casa, sem opção de trocar (fora do escopo).
