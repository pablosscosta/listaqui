# 0015. Excluir a conta apaga a pessoa e mantém os itens da casa

- **Status:** aceita
- **Data:** 2026-12-21

## Contexto
- O app vai ser aberto para pessoas desconhecidas, e a LGPD dá a elas o direito de eliminar os próprios dados (issue #12, [spec 0008](../specs/0008-excluir-conta-e-sair-da-casa.md)).
- Os itens pertencem à casa, não a quem os adicionou ([ADR 0004](0004-modelo-de-dados.md)). Se a saída de alguém apagasse esses itens, a lista dos outros ficaria vazia.
- Hoje, sair da casa ou apagar a conta só é possível pelo admin. O que precisa acontecer nos três caminhos (tela, exclusão, admin) é o mesmo: devolver os itens "vai comprar", tirar o nome da pessoa dos itens e não deixar casa sem membros.

## Decisão
- Excluir a conta **apaga a linha do usuário** (nome, e-mail e hash da senha) e exige a senha. Os itens que a pessoa criou ou comprou ficam na lista, sem o nome dela (`SET_NULL`; a tela mostra "Outra pessoa comprou").
- A saída da casa é **uma regra só**: `leave_household` em `households/services.py`. Ela é usada por `DELETE /api/households/{id}/members/me/` e pelo `pre_delete` do usuário, então vale também para a exclusão pela tela e para o admin. Itens assumidos voltam a pendente com a atualização condicional da [ADR 0005](0005-eu-compro-atomico.md).
- A última pessoa a sair **apaga a casa** com os itens. A saída trava a linha da casa (`select_for_update`) até terminar.

## Alternativas
- **Anonimizar o usuário (trocar nome e e-mail, desativar a conta):** guarda uma linha que não serve para nada e deixa dúvida se a eliminação foi completa. Não há histórico que precise do id da pessoa.
- **Apagar também os itens que a pessoa criou:** esvaziaria a lista dos outros membros por causa da saída de uma pessoa.
- **Repetir a regra em cada rota:** o admin ficaria de fora, e uma conta apagada por lá deixaria casa vazia ou item "vai comprar" sem dono, que o CHECK do banco recusa.

## Consequências
- Nenhuma migração: bastaram os `SET_NULL` e o CHECK que já existiam.
- Quem entra por convite no instante em que a última pessoa sai recebe 404 ("Este convite não vale mais"): a chave estrangeira falha no commit e o erro é convertido.
- No SQLite (produção, [ADR 0009](0009-banco-sqlite.md)) o `select_for_update` não tem efeito. A ordem das saídas é garantida porque o SQLite faz uma escrita por vez; duas saídas no mesmo instante podem, raramente, responder "database is locked" (500) em vez de esperar. A trava passa a valer se o banco mudar para PostgreSQL.
- O `django_admin_log` guarda o nome da pessoa (`object_repr`) quando a conta é apagada **pelo admin**. A exclusão pela tela não gera esse registro.
- As sessões da pessoa em outros aparelhos deixam de valer na próxima requisição, porque o usuário não existe mais. Encerrá-las ativamente fica para a issue #21.
