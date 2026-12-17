# Spec 0003: Lista do mês e lista de urgentes

- **Status:** implementada
- **Item do roadmap:** 3. Lista do mês e lista de urgentes ([ADR 0004](../adr/0004-modelo-de-dados.md), [ADR 0012](../adr/0012-nome-do-item-sem-acento-e-sem-maiusculas.md))

## Objetivo
Quem divide a casa anota num lugar só o que precisa comprar: a lista do mês (compra grande) e a de urgentes ("acabou o café"). Qualquer membro adiciona, corrige, troca de lista e remove itens, e o app avisa quando o item já está anotado, para a lista não ficar com "Café" duas vezes.

Deu certo quando: dois membros da mesma casa veem os mesmos itens nas duas listas, cada um consegue adicionar, editar, mover e remover; anotar um item repetido na mesma lista mostra "Café já está na lista."; e uma pessoa de outra casa recebe 404 em qualquer item que não é da casa dela.

## Comportamento

### Listas
- **Dado** uma casa recém-criada **quando** um membro abre a tela Listas **então** vê as abas "Urgentes" e "Mensal", as duas com contador 0 e o aviso de lista vazia. As listas não são registros no banco: são o campo `list` do item (ADR 0004), então existem desde a criação da casa.
- **Dado** itens nas duas listas **quando** um membro abre a tela **então** a aba "Urgentes" vem aberta, cada aba mostra quantos itens tem e cada lista mostra os itens do mais novo para o mais antigo.
- **Dado** dois membros da mesma casa **quando** cada um lê os itens **então** recebem os mesmos dados. (Ver as mudanças do outro sem recarregar é do item 4.)

### Adicionar
- **Dado** a aba aberta **quando** o membro digita um nome (1 a 60 caracteres, sem contar espaços nas pontas) e toca em "Adicionar" **então** o item entra no topo dessa lista como pendente, o campo é limpo e continua com o foco (para anotar vários seguidos).
- **Dado** um nome vazio ou só com espaços, ou com mais de 60 caracteres **quando** tenta adicionar **então** 400 com a mensagem no campo `name`, e nada é criado.
- **Dado** que "Café" já está na lista e não foi comprado **quando** alguém adiciona "café", " CAFÉ " ou "cafe" na mesma lista (sem diferenciar maiúsculas nem acentos; pedido do Pablo na validação local) **então** 409 "Café já está na lista." (com o nome como está anotado) e nada é criado. Vale também para dois envios ao mesmo tempo: a regra está no banco.
- **Dado** que "Café" está na lista do mês **quando** alguém adiciona "Café" em Urgentes **então** o item é criado: a regra vale por lista.

### Editar e mover
- **Dado** um item **quando** o membro toca nele **então** abre o painel do item com os campos "Nome" e "Observação" (opcional, até 200 caracteres, ex.: "a de 500 g"), "Salvar", "Mover para Mensal" (ou "Mover para Urgentes"), "Remover item" e "Fechar".
- **Dado** o painel aberto **quando** muda nome ou observação e toca em "Salvar" **então** o item é atualizado, o painel fecha e a lista mostra os dados novos. Observação vazia apaga a observação.
- **Dado** o painel aberto **quando** toca em "Mover para Mensal" **então** o item sai de Urgentes, entra na lista Mensal e os contadores mudam; o painel fecha e a tela avisa "Café foi para Mensal." Alterações não salvas nos campos são descartadas no mover.
- **Dado** que o nome novo ou a lista de destino já tem outro item pendente com o mesmo nome **quando** salva ou move **então** 409 "Café já está na lista." e o item não muda. Corrigir maiúsculas ou acentos do próprio item ("cafe" → "Café") é permitido.
- **Dado** um nome inválido ou observação com mais de 200 caracteres **quando** salva **então** 400 com a mensagem no campo.

### Remover
- **Dado** o painel aberto **quando** toca em "Remover item" **então** o painel pergunta "Remover Café da lista?" com "Sim, remover" e "Cancelar" (o foco vai para "Cancelar"). A pergunta fica dentro do próprio painel, sem `window.confirm`: janela nativa não segue a marca e pode ser bloqueada em navegadores embutidos.
- **Dado** a pergunta na tela **quando** toca em "Sim, remover" **então** o item é apagado, o painel fecha e a tela avisa "Café foi removido." Em "Cancelar", nada muda e o painel continua aberto.
- **Dado** que outro membro já removeu o item **quando** salva, move ou remove **então** 404 "Este item não está mais na lista.", o painel fecha e a lista é recarregada.

### Isolamento
- **Dado** uma pessoa de outra casa **quando** lê, altera ou remove um item pelo id **então** 404 `NOT_FOUND` no formato padrão, igual a um id que não existe, e o item não muda.
- **Dado** uma pessoa logada sem casa **quando** chama a API de itens **então** a listagem vem vazia e criar responde 409 "Crie ou entre numa casa para usar as listas." (no app, ela nem chega à tela: vai para Boas-vindas).
- **Dado** um envio com `household`, `status`, `claimed_by` ou `created_by` **quando** cria ou edita **então** esses campos são ignorados: a casa é sempre a de quem está logado, e o status é só leitura até o item 4.

## Contrato

### Modelo (ADR 0004, sem mudança de decisão)
`items.Item`:
- `household` (FK, `CASCADE`), `list` (`monthly`/`urgent`), `name` (até 60), `note` (até 200, vazio por padrão) e `name_key` (até 120, calculado pelo modelo; ver abaixo).
- `status` (`pending`/`claimed`/`purchased`, padrão `pending`) e `claimed_by` (FK opcional, `SET_NULL`): criados agora para o item 4 não precisar de migração; nesta entrega todo item é `pending`.
- `created_by` (FK opcional, `SET_NULL`: apagar uma conta não apaga os itens da casa), `created_at`, `updated_at`.
- Restrições no banco:
  - `UniqueConstraint(fields=["household", "list", "name_key"], condition=~Q(status="purchased"))`: nome único por casa e lista entre itens não comprados, sem diferenciar maiúsculas nem acentos ([ADR 0012](../adr/0012-nome-do-item-sem-acento-e-sem-maiusculas.md)).
  - `CheckConstraint`: `claimed` exige `claimed_by`; `pending` não pode ter `claimed_by`.
- Índice em `(household, list)` para a listagem.

### API
| Método e rota | Login | Entrada | Sucesso | Erros |
|---|---|---|---|---|
| `GET /api/items/` | exige | — | 200 paginado (`count`, `next`, `previous`, `results`), itens das duas listas da casa, do mais novo para o mais antigo | 401 |
| `POST /api/items/` | exige, membro | `{"list", "name", "note"?}` | 201 com o item | 400; 409 duplicado ou sem casa |
| `PATCH /api/items/{id}/` | exige, membro | qualquer de `{"list", "name", "note"}` | 200 com o item | 400; 404; 409 duplicado |
| `DELETE /api/items/{id}/` | exige, membro | — | 204 | 404 |

Item na resposta:
```json
{
  "id": 7, "list": "urgent", "name": "Café", "note": "a de 500 g",
  "status": "pending", "claimed_by": null,
  "created_by": {"id": 1, "display_name": "Ana"},
  "created_at": "...", "updated_at": "..."
}
```
- Ordem: `-created_at, -id` (estável mesmo com dois itens no mesmo instante). Página de 100 itens (padrão do projeto); o frontend segue `next` até o fim e descarta ids repetidos (um item novo entre duas leituras empurra os outros de página).
- Editar grava só os campos enviados (`update_fields`): uma mudança feita ao mesmo tempo por outro membro, inclusive o "Eu compro" do item 4, não é desfeita.
- Sem N+1: `select_related("created_by", "claimed_by")`; o número de consultas não cresce com o número de itens (testado).
- **Duplicado responde 409 `CONFLICT`** com a mensagem "Café já está na lista." no formato padrão, como os outros conflitos do projeto (casa já existente; "Eu compro" no item 4). Não é 400 porque o dado enviado é válido; o que impede é o estado da lista. O frontend mostra a mensagem abaixo do campo "Nome". A checagem é feita antes de gravar (para a mensagem citar o item existente) e a restrição do banco cobre a corrida (o `IntegrityError` vira o mesmo 409).
- **Chave do nome (ADR 0012):** o item guarda `name_key`, o nome sem espaços nas pontas, sem acentos e em minúsculas ("CAFÉ" e "cafe" viram `cafe`), calculado pelo `save()` do modelo. A checagem da API e a restrição do banco usam essa chave; o nome aparece como foi escrito. Foi escolhida porque o `LOWER` do SQLite só converte letras ASCII e o `unaccent` só existe no PostgreSQL.

### Telas
- **Listas** (`/`, substitui a tela inicial provisória):
  - Topo: nome da casa e link "Casa" (membros e convite).
  - Abas "Urgentes 3" e "Mensal 12" (`role="tablist"`, contador também no nome acessível: "Urgentes, 3 itens").
  - Campo "Adicionar em Urgentes" (ou "em Mensal") com o botão "Adicionar", no topo da lista.
  - Itens: nome em destaque e observação abaixo, em texto secundário; a linha inteira é um botão com `--tap-target` que abre o painel.
  - Estados: carregando ("Carregando as listas…"), erro de rede ("Não deu para carregar as listas." e "Tentar de novo"), vazio ("Nada urgente por aqui." / "A lista mensal está vazia.") e sucesso. Botões desabilitados enquanto enviam; avisos de confirmação com `role="status"`.
- **Painel do item**: `<dialog>` nativo sobre a lista (no celular ocupa a parte de baixo da tela; em telas largas fica centralizado), com foco no campo "Nome" ao abrir, `Esc` e "Fechar" para sair e o foco voltando ao item. Depois de mover ou remover, o item some da lista; o foco vai para o aviso ("Café foi para Mensal."). Um 409 ao mover aparece como aviso geral do painel, não no campo "Nome".
- Mobile-first em 320 px, conferido em 768, 1024 e 1440 px; cores e espaços de `tokens.css`; textos no tom de `docs/marca.md`.
- TanStack Query (já no projeto desde o item 2): uma consulta `["items"]` (cada pessoa tem uma casa só, e sair da conta apaga a consulta); cada alteração recarrega essa consulta e só termina quando a lista nova chega. A consulta a cada 10 s é do item 4.

## Critérios de aceite
- [x] Casa nova mostra as duas listas vazias, com contador 0, e aceita itens nas duas.
- [x] Qualquer membro adiciona (nome obrigatório), edita nome e observação e remove itens; nome e observação inválidos respondem 400 no campo.
- [x] Mover troca o item de lista e atualiza os contadores.
- [x] Item repetido na mesma lista (sem diferenciar maiúsculas, acentos e espaços nas pontas), ao adicionar, renomear ou mover, responde 409 "Café já está na lista." e a tela mostra a mensagem no campo; o mesmo nome na outra lista é permitido.
- [x] A restrição de nome único e o `CHECK` de status existem no banco (testados criando direto pelo ORM).
- [x] Pessoa de outra casa recebe 404 ao ler, alterar ou remover item, e o item não muda; a listagem só traz itens da própria casa.
- [x] Listagem paginada, em ordem estável, sem N+1.
- [x] Tela Listas e painel testados com Testing Library nos quatro estados, incluindo duplicado e erro de rede.
- [x] Não muda: formato de erro, login, sessão, casa e convite dos itens 1 e 2; a tela "Casa" continua acessível pelo topo.
- [x] Cobertura acima de 70% nos dois lados; lint, testes e build passando.

## Fora do escopo
- "Eu compro", "Comprei", "Limpar comprados" e a consulta a cada 10 s: item 4 (os campos de status já entram agora).
- Desfazer a remoção: a confirmação no painel já evita o toque acidental.
- Quantidade, categoria, ordem manual e busca: não estão nos critérios do MVP.
- Editar sem conexão: fora do MVP (o item 5 só mostra a última versão).
- Grafia certa automática ("cafe" ou "CAFE" entra como "Café") e sugestão de itens, por um catálogo de itens comuns e pelo histórico da casa (ideia do Pablo na validação local). Depende de uma fonte da grafia certa; a `name_key` já serve de chave para essa ligação.
- Deixar o urgente mais rápido que mandar mensagem no grupo da família (ideia do Pablo durante a implementação, para avaliar depois): notificação quando alguém adiciona um urgente, atalho para os urgentes ao abrir o app e "Eu compro"/"Comprei" num toque, direto na linha. O toque direto cabe no item 4; a notificação está em "Fora do MVP" no roadmap.

## Decisões (perguntas respondidas na aprovação)
As quatro propostas foram aceitas. Na validação local, o Pablo pediu "Mensal" no lugar de "Do mês" (a tela usa "Mensal"; o valor na API continua `monthly`) e a confirmação antes de remover (item 3 abaixo).

1. **Duplicado como 409 `CONFLICT`** (proposta acima) ou 400 com um código próprio (`DUPLICATE_ITEM`)? O 409 reaproveita o formato que o projeto já usa e não exige código novo.
2. **Aba aberta ao entrar:** "Urgentes" (proposta: é a lista do dia a dia) ou a última aba usada?
3. **Remover sem confirmação** (proposta) ou pedir "Remover Café?" antes? *Na validação local, o Pablo pediu a confirmação; feita dentro do painel.*
4. **Observação ao adicionar:** o campo do topo só pede o nome e a observação é posta no painel (proposta, para anotar rápido). Ou quer os dois campos no topo?
