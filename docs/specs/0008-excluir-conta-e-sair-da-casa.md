# Spec 0008: Excluir conta e sair da casa

- **Status:** implementada
- **Issue:** #12

## Objetivo
O app vai ser aberto para pessoas desconhecidas. Quem testar precisa poder sair de uma casa e apagar a própria conta e os dados dela (LGPD, direito de eliminação). Hoje não existe nenhuma das duas opções: só o admin consegue fazer isso.

Deu certo quando:
- um membro sai da casa sozinho, deixa de ver as listas, e os outros deixam de ver o nome dele;
- uma pessoa apaga a própria conta depois de confirmar a senha, e nome, e-mail e sessão somem do banco;
- nenhum item fica preso como "vai comprar" de alguém que saiu;
- nenhuma casa fica sem membros ocupando espaço.

## Comportamento atual
- A pessoa só sai da casa ou apaga a conta pelo admin.
- Apagar a conta pelo admin já devolve os itens "vai comprar" para pendente (`items/signals.py`) e mantém os itens que ela criou ou comprou, sem o nome (`SET_NULL`); a tela mostra "Outra pessoa comprou".
- Apagar a conta pelo admin deixa a casa sem membros quando ela era a última, com os itens.
- O botão "Sair" do topo encerra a sessão (logout).

## Novo comportamento

### Sair da casa
- **Dado** um membro **quando** toca em "Sair da casa" na tela da casa **então** o app pede confirmação: "Você deixa de ver as listas desta casa. Para voltar, precisa de um convite novo." com "Sair da casa" e "Cancelar".
- **Dado** a confirmação **quando** a saída termina **então** a pessoa continua logada, sem casa, e vai para "Boas-vindas" (pode criar outra casa ou entrar por convite).
- **Dado** que a pessoa saiu **quando** lê a casa, a lista ou um item dela pela API **então** 404, igual a qualquer casa de fora (ADR 0004).
- **Dado** que a pessoa saiu **quando** os outros membros abrem a casa **então** ela não aparece em "Membros".
- **Dado** itens que a pessoa assumiu ("vai comprar") **quando** ela sai **então** voltam a pendente, numa atualização condicional como a da ADR 0005 (`filter(status="claimed", claimed_by=pessoa).update(status="pending", claimed_by=None)`). Se outra pessoa assumir no meio, nada é desfeito.
- **Dado** itens da casa que a pessoa criou ou comprou **quando** ela sai **então** continuam na lista, sem o nome dela (a tela mostra "Outra pessoa comprou", como já acontece com conta apagada). Assim os outros deixam de ver o nome dela também nos itens.
- **Dado** que a pessoa é a última da casa **quando** pede para sair **então** a confirmação avisa "Você é a última pessoa da casa: as listas e o convite serão apagados." e, ao confirmar, a casa é apagada com todos os itens.
- **Dado** duas últimas pessoas saindo ao mesmo tempo **quando** as duas saídas terminam **então** a casa é apagada (a saída trava a linha da casa até terminar; nenhuma casa fica sem membros).
- **Dado** uma casa de outra pessoa ou que não existe **quando** alguém tenta sair dela **então** 404 e nada muda.
- **Dado** uma falha de conexão **quando** a pessoa confirma **então** a tela mostra o erro e continua na casa.

### Excluir a conta
- **Dado** uma pessoa logada, com ou sem casa **quando** abre "Sua conta" (link "Conta" no topo, ao lado de "Sair") **então** vê o nome, o e-mail e a seção "Excluir conta", com o aviso "Apaga seu nome, seu e-mail e sua senha. Os itens que você adicionou continuam na lista da casa, sem o seu nome. Não dá para desfazer." e o campo "Sua senha".
- **Dado** a senha certa **quando** toca em "Excluir minha conta" **então** a pessoa sai da casa como acima (itens assumidos voltam a pendente, itens ficam sem o nome, casa vazia é apagada), a conta é apagada do banco, a sessão é encerrada e o app vai para a tela "Conta excluída", com a confirmação "Sua conta foi excluída." e os botões "Criar conta" e "Entrar".
- **Dado** a senha errada **quando** toca em "Excluir minha conta" **então** 400 com "Senha incorreta." no campo `password` e nada muda.
- **Dado** o campo vazio **quando** toca em "Excluir minha conta" **então** o app mostra "Digite sua senha." sem chamar a API (a API também responde 400).
- **Dado** 10 tentativas com senha no mesmo minuto, do mesmo IP (login, cadastro e exclusão somados) **quando** faz a 11ª **então** 429 com a mensagem padrão. A exclusão usa o mesmo limite de `credentials`, para que uma sessão roubada não sirva para adivinhar a senha.
- **Dado** sessões da mesma conta em outros aparelhos **quando** a conta é apagada **então** elas deixam de valer na próxima requisição (o Django não acha o usuário e responde 401). As linhas dessas sessões no banco só guardam o id e expiram sozinhas.

### Sem login
- **Dado** uma pessoa sem login **quando** chama sair da casa ou excluir conta **então** 401 `NOT_AUTHENTICATED` no formato padrão.

## O que não pode mudar
- Isolamento entre casas: dado de outra casa responde 404.
- "Eu compro" continua atômico, com 409 quando outra pessoa assumiu antes.
- Formato de erro único `{"error": {"code", "message", "details"}}`.
- Limites da spec 0007: as duas ações contam nas 60 alterações por minuto por pessoa.
- O botão "Sair" do topo continua sendo o logout.
- Apagar a conta pelo admin continua funcionando e passa a apagar a casa vazia também.

## Contrato

### API
| Método e rota | Login | Entrada | Sucesso | Erros |
|---|---|---|---|---|
| `DELETE /api/households/{id}/members/me/` | exige, membro | — | 204 | 401; 404 não é membro; 429 |
| `DELETE /api/users/me/` | exige | `{"password"}` | 204 e a sessão é encerrada | 400 senha errada ou vazia; 401; 429 |

- `DELETE` com corpo JSON: o DRF lê o corpo normalmente e o `fetch` envia. A alternativa seria `POST /api/users/me/deletion/`, que soa menos REST.
- A regra fica num serviço só (`households/services.py: leave_household`), usado pelas duas rotas e pelo `pre_delete` do usuário (admin incluído), dentro de uma transação que trava a casa (`select_for_update`).

### Telas
- **Casa** (`/casa`): seção "Sair da casa" no fim, com o passo de confirmação.
- **Sua conta** (`/conta`, nova, para quem está logado, com ou sem casa): nome, e-mail e "Excluir conta" com o campo de senha.
- **Topo** (`AppLayout`): link "Conta" ao lado de "Sair".
- **Conta excluída** (`/conta-excluida`, nova, sem guarda de rota): a confirmação e os botões "Criar conta" e "Entrar". Só aparece logo depois da exclusão; aberta pelo endereço, volta para o início. A tela limpa a sessão do app depois de aparecer. Mudou durante a implementação: a ideia era mostrar o aviso em "Entrar", mas a troca de rota (em transição) e a limpeza da sessão (prioridade síncrona) disputavam, e às vezes a guarda de "Sua conta" mandava a pessoa para "Entrar" sem o aviso.
- Mobile-first, conferida em 320, 768, 1024 e 1440 px; botões com `--tap-target`; o botão de excluir usa o estilo da ação principal em tomate, com a confirmação de senha como barreira.

## Requisitos não funcionais
- Dados pessoais: depois da exclusão não sobra nome, e-mail nem hash de senha da pessoa no banco (a linha do usuário é apagada, não anonimizada).
- Disco: casa vazia não fica no banco.
- Segurança: a exclusão exige a senha e conta no limite de tentativas com senha.
- Nenhuma dependência nova e nenhuma migração.

## Critérios de aceite
- [ ] Sair da casa: 204; depois disso a casa, as listas e os itens dela respondem 404 para quem saiu; os outros não o veem em "Membros". Com teste.
- [ ] Itens "vai comprar" de quem sai ou é excluído voltam a pendente; itens criados ou comprados ficam sem o nome. Com teste.
- [ ] Casa sem membros é apagada com os itens, saindo pela tela, excluindo a conta ou apagando pelo admin. Com teste.
- [ ] Excluir conta com a senha certa: 204, o usuário some do banco e a sessão deixa de valer. Com teste.
- [ ] Senha errada ou vazia: 400 no campo `password` e nada muda; sem login: 401; casa de outra pessoa: 404. Com teste.
- [ ] A exclusão conta no limite de `credentials` (11ª tentativa responde 429). Com teste.
- [ ] Telas: confirmação de saída (com o aviso de última pessoa), página "Sua conta", erro de senha e tela "Conta excluída". Com teste de comportamento.
- [ ] O que não pode mudar segue passando (suíte atual verde).
- [ ] Lint, testes (cobertura de 70% ou mais nos dois lados) e build passam.

## Riscos aceitos
Registrados na [ADR 0015](../adr/0015-excluir-conta-e-sair-da-casa.md):
- No SQLite, o `select_for_update` não tem efeito. Duas saídas no mesmo instante podem, raramente, responder 500 ("database is locked").
- Excluir a conta pelo admin deixa o nome da pessoa no `django_admin_log`. A exclusão pela tela não gera esse registro.
- Duas requisições da mesma pessoa, adicionar um item e sair como última da casa, no mesmo instante: o item pode cair numa casa já apagada e responder 500.

## Fora do escopo
- Encerrar as sessões dos outros aparelhos ativamente (#21): hoje elas já deixam de valer porque o usuário não existe mais.
- Exportar os próprios dados antes de excluir (portabilidade da LGPD): o app guarda pouco além da lista, que a pessoa já vê.
- Remover outra pessoa da casa: não existe dono da casa no modelo (ADR 0004).
- Período de carência ou "desfazer" a exclusão: exigiria guardar os dados por um tempo, o contrário do pedido.

## Perguntas em aberto
- Itens que a pessoa criou ficam na lista sem o nome dela (como já acontece hoje ao apagar pelo admin). Prefere que sejam apagados junto? Mantê-los evita que uma saída esvazie a lista dos outros.
- Link "Conta" no topo, ao lado de "Sair", está bom? A outra opção é um link só na tela da casa e em "Boas-vindas".
