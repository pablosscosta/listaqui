# Spec 0004: "Eu compro" → "Comprei"

- **Status:** implementada
- **Item do roadmap:** 4. "Eu compro" → "Comprei" ([ADR 0005](../adr/0005-eu-compro-atomico.md), [ADR 0006](../adr/0006-sincronizacao-por-consulta-periodica.md))

## Objetivo
Evitar compra em dobro. Quem vai passar no mercado marca "Eu compro" nos itens que vai trazer, e os outros membros da casa veem "Ana vai comprar" em até 10 s. Ao comprar, a pessoa marca "Comprei" e o item fica riscado até alguém limpar os comprados.

Deu certo quando: dois membros tocam em "Eu compro" no mesmo item e só um fica com ele, enquanto o outro recebe "Ana já ficou com esse item." (409, garantido pelo banco); só quem assumiu desiste ou marca "Comprei"; e a lista de um membro mostra a ação do outro sem recarregar a página.

## Comportamento

### Eu compro
- **Dado** um item pendente **quando** um membro toca em "Eu compro" **então** o item passa a `claimed`, com `claimed_by` igual a ele. Ele vê "Você vai comprar" e os outros veem "Ana vai comprar".
- **Dado** que Ana e Bia tocam em "Eu compro" no mesmo item ao mesmo tempo **quando** as duas requisições chegam **então** só uma é gravada. A outra recebe 409 `CONFLICT` "Ana já ficou com esse item.", e a lista dela é recarregada. Um único `UPDATE ... WHERE status='pending'` garante a regra; não há leitura antes da gravação (ADR 0005).
- **Dado** que Ana já assumiu o item **quando** a própria Ana toca de novo em "Eu compro" (dois toques, tela atrasada) **então** responde 200 com o item sem mudança. Repetir a ação não é erro.
- **Dado** um item já comprado **quando** alguém toca em "Eu compro" (tela atrasada) **então** 409 "Esse item já foi comprado." e a lista é recarregada.

### Desistir
- **Dado** um item que Ana assumiu **quando** Ana toca em "Desistir" **então** o item volta a pendente, sem `claimed_by`, e todos voltam a ver "Eu compro".
- **Dado** um item que Ana assumiu **quando** Bia tenta desistir **então** 409 "Só Ana pode desistir desse item." e o item não muda.
- **Dado** um item pendente ou comprado **quando** alguém tenta desistir **então** 409 "Ninguém ficou com esse item." (pendente) ou "Esse item já foi comprado." (comprado).

### Comprei
- **Dado** um item que Ana assumiu **quando** Ana toca em "Comprei" **então** o item passa a `purchased` e `claimed_by` continua sendo Ana. Todos veem o nome riscado e "Ana comprou" escrito (você: "Você comprou").
- **Dado** um item que Ana assumiu **quando** Bia tenta marcar "Comprei" **então** 409 "Só Ana pode marcar esse item como comprado." e o item não muda.
- **Dado** um item pendente **quando** alguém tenta marcar "Comprei" **então** 409 "Toque em Eu compro antes." (decisão 2). Dado um item já comprado, a ação repetida por quem comprou responde 200 sem mudança.

### Limpar comprados
- **Dado** uma lista com itens comprados **quando** qualquer membro toca em "Limpar comprados" **então** os comprados **daquela lista** são apagados, e a tela avisa "2 itens comprados saíram da lista." Os pendentes e os assumidos não mudam.
- **Dado** uma lista sem comprados **então** o botão não aparece. Se a API receber o pedido mesmo assim, responde 200 com `{"removed": 0}`.
- Um item comprado não conta para a regra de nome repetido (já é assim desde a spec 0003): depois de "Café" comprado, dá para anotar "Café" de novo sem limpar.

### Sincronização (ADR 0006)
- **Dado** o app aberto e visível **quando** passam 10 s **então** a lista é lida de novo e mostra o que os outros fizeram.
- **Dado** o app em segundo plano **então** não há consulta. **Quando** a pessoa volta para ele (foco da janela) ou o abre, a lista é lida na hora.
- **Dado** o painel de um item aberto **quando** a lista é atualizada por trás **então** o painel continua aberto e os campos digitados não se perdem. Ações sobre um item desatualizado são resolvidas pelo 409 ou pelo 404 acima.

### Isolamento e o que não muda
- **Dado** uma pessoa de outra casa **quando** usa "Eu compro", "Desistir" ou "Comprei" pelo id **então** 404 `NOT_FOUND`, igual a um id inexistente, e o item não muda. "Limpar comprados" só apaga itens da casa de quem pediu.
- Sem login, as rotas novas respondem 401 no formato padrão.
- Editar, mover e remover continuam como na spec 0003, para qualquer membro e em qualquer status. Remover um item que outra pessoa assumiu continua permitido.
- `status` e `claimed_by` continuam só leitura no `PATCH`: só as rotas novas os alteram.
- **Dado** que Ana assumiu itens **quando** a conta dela é apagada (pelo admin) **então** esses itens voltam a pendentes, e os que ela comprou ficam sem nome ("Outra pessoa comprou"). Sem isso, o `SET_NULL` deixaria item `claimed` sem `claimed_by`, o que o `CHECK` recusa. (Achado na auditoria: o "Eu compro" tornou o caso alcançável; corrigido com um `pre_delete` em `items/signals.py`.)

## Contrato

### Modelo
Sem migração: `status` e `claimed_by` já existem (spec 0003). O `CHECK` atual já aceita `purchased` com `claimed_by` preenchido, que agora guarda quem comprou.

### API
Cada ação é uma rota própria, e não um `PATCH` de `status`. Assim cada uma tem uma condição de `UPDATE` própria e uma permissão clara. As rotas usam substantivos, como no resto da API: "quem vai comprar" (`claim`) e "a compra" (`purchase`) são sub-recursos do item. O `PUT` é idempotente, que é o comportamento pedido para o toque repetido. (Ajuste feito na implementação: a versão aprovada usava `POST .../claim/`, `.../unclaim/`, `.../purchase/` e `.../clear-purchased/`, que são verbos na URL.)

| Ação | Método e rota | Condição do `UPDATE` | Sucesso | Erros |
|---|---|---|---|---|
| Eu compro | `PUT /api/items/{id}/claim/` | `status='pending'` | 200 com o item | 404; 409 já assumido ou comprado |
| Desistir | `DELETE /api/items/{id}/claim/` | `status='claimed' AND claimed_by=eu` | 200 com o item | 404; 409 |
| Comprei | `PUT /api/items/{id}/purchase/` | `status='claimed' AND claimed_by=eu` | 200 com o item | 404; 409 |
| Limpar comprados | `DELETE /api/items/purchased/?list=urgent` | `DELETE ... WHERE status='purchased' AND list=?` | 200 `{"removed": n}` | 400 lista inválida |

- Todas exigem login, filtram pela casa e não têm corpo.
- O `UPDATE` grava também `updated_at` (o `.update()` do ORM não aciona o `auto_now`).
- Quando o `UPDATE` não muda nenhuma linha, o servidor lê o item uma vez para escolher a resposta: 404 se não existe na casa; 200 se já está no estado pedido por quem pediu; senão 409 com a mensagem do cenário, citando o `display_name` atual de `claimed_by`.
- As ações e as mensagens ficam em `items/buying.py`; as do item 3 continuam em `items/services.py`.

### Telas
- **Linha do item** (Listas): o nome e a observação continuam num botão que abre o painel. Ao lado dele, quando cabe, fica o botão da ação (fora do botão da linha, porque botão dentro de botão não é permitido):
  - pendente: botão "Eu compro";
  - assumido por mim: texto "Você vai comprar" e botão "Comprei";
  - assumido por outra pessoa: só o texto "Ana vai comprar", sem botão;
  - comprado: nome riscado, ícone ✓ e "Ana comprou" (ou "Você comprou"), sem botão.
- **Estado nunca só pela cor:** o texto do estado aparece sempre escrito. "Vai comprar" usa fundo `--color-mustard` com texto `--color-ink`, ou texto `--color-mustard-text`. Comprado usa `--color-leaf` com o nome riscado. Os botões têm altura mínima `--tap-target`.
- **Ordem:** pendentes e assumidos primeiro, do mais novo para o mais antigo (como hoje); comprados no fim da lista. O contador da aba conta só o que falta comprar (pendentes e assumidos).
- **Limpar comprados:** botão secundário abaixo da lista, "Limpar comprados (2)", só quando há comprados na aba aberta. Ele apaga sem pedir confirmação (decisão 3).
- **Painel do item:** ganha a linha de estado e, para quem assumiu, "Desistir" e "Comprei". Desistir fica só no painel, para não ser tocado por engano na lista.
- **Avisos:** um 409 aparece como aviso geral de erro no topo da lista (ou no painel, se a ação veio de lá), e a lista é recarregada. O sucesso não tem aviso, porque a mudança de estado na própria linha já mostra o resultado. O botão fica desabilitado enquanto envia. Depois da ação, o foco vai para o botão da linha, que lê o novo estado ("Café, Você vai comprar"): o botão tocado some quando a lista volta, e o foco cairia no topo da página (achado na auditoria).
- **Consulta periódica:** `useItems` com `refetchInterval: 10_000` e `refetchOnWindowFocus` (o TanStack Query pausa o intervalo em segundo plano por padrão).
- **Responsividade:** mobile-first em 320 px, conferido em 768, 1024 e 1440 px. Em 320 px, o botão da ação fica abaixo do nome se não couber ao lado.

## Critérios de aceite
- [x] "Eu compro" num item pendente o deixa como assumido por quem tocou, e os outros membros veem "Ana vai comprar".
- [x] Dois "Eu compro" no mesmo item: o segundo recebe 409 "Ana já ficou com esse item." no formato padrão, e o item continua de quem chegou primeiro (teste de API obrigatório, ADR 0005).
- [x] Só quem assumiu desiste ou marca "Comprei"; outra pessoa recebe 409 e o item não muda (testado na API).
- [x] O item comprado aparece riscado, com "Ana comprou" escrito, até "Limpar comprados", que apaga só os comprados da lista aberta e da própria casa.
- [x] Pessoa de outra casa recebe 404 nas três ações, e "Limpar comprados" não toca itens de outra casa (testado na API).
- [x] A lista é lida a cada 10 s com o app visível e ao voltar para ele (testado no frontend com tempo simulado).
- [x] Testes de comportamento no frontend para "Eu compro", o 409, "Desistir", "Comprei" e "Limpar comprados".
- [x] Estado indicado por texto, e não só pela cor; tokens mustard e leaf; alvos com `--tap-target`; tela conferida em 320, 768, 1024 e 1440 px.
- [x] Não muda: adicionar, editar, mover, remover, duplicado (409), formato de erro, login e casa dos itens 1 a 3.
- [x] Cobertura acima de 70% nos dois lados; lint, testes e build passando.

## Fora do escopo
- **Desfazer o "Comprei":** quem marcou por engano pode anotar o item de novo; desfazer exigiria tratar o nome repetido que já tenha entrado nesse meio tempo.
- **Notificação push quando alguém assume ou adiciona um urgente:** está em "Fora do MVP" no roadmap.
- **Tempo real (WebSocket/SSE):** descartado pela ADR 0006.

## Decisões (perguntas respondidas na aprovação)
As cinco propostas foram aceitas: mensagens sem artigo antes do nome, "Comprei" só depois de "Eu compro", "Limpar comprados" sem confirmação e só na aba aberta, e "Eu compro"/"Comprei" na linha com "Desistir" no painel.

1. **Artigo antes do nome.** O guia de marca usa "A Ana já ficou com esse item.", mas o app não sabe o artigo de cada nome ("A João"). Proposta: sem artigo nas mensagens, ou seja, "Ana já ficou com esse item." e "Só Ana pode desistir desse item.", como já acontece em "Ana vai comprar". Ou prefere manter "A Ana"?
2. **"Comprei" direto num item pendente.** Proposta: não; é preciso assumir antes, como diz o roadmap, e o toque direto na linha deixa isso em dois toques. A alternativa é permitir "Comprei" num pendente (quem comprou de passagem), registrando a pessoa como `claimed_by`.
3. **Confirmação em "Limpar comprados".** Proposta: sem confirmação, porque só some o que já foi comprado. Ou quer "Limpar 2 comprados?" antes, como no remover?
4. **Escopo do "Limpar comprados".** Proposta: só a aba aberta, porque o botão está na aba. A alternativa é limpar as duas listas de uma vez.
5. **Toque direto na linha** (sua ideia no item 3). Proposta: "Eu compro" e "Comprei" ficam na linha, e "Desistir" fica só no painel. Ou prefere tudo só no painel?
