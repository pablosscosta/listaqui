# 0004. Modelo de dados: uma casa por usuário e a lista como campo do item

- **Status:** aceita; a regra de nome único foi substituída pela [0012](0012-nome-do-item-sem-acento-e-sem-maiusculas.md)
- **Data:** 2026-12-16

## Contexto
Cada casa tem sempre as mesmas duas listas: a do mês e a de urgentes. No MVP, cada pessoa mora numa casa só. Os dados de uma casa nunca podem vazar para outra.

## Decisão
- `User.household`: chave estrangeira opcional (vazia antes de criar ou entrar numa casa).
- `Household`: `name` e `invite_token` único; gerar um novo token invalida o link antigo.
- `Item`: `household`, `list` (`monthly`/`urgent`), `name`, `note`, `status` (`pending`/`claimed`/`purchased`), `claimed_by`, `created_by` e datas. A lista é um campo, não uma tabela: "mover de lista" é alterar o campo.
- Regras no banco: nome único por casa e lista entre itens não comprados (sem diferenciar maiúsculas); `CHECK` de que item `claimed` tem `claimed_by` e item `pending` não tem.
- Toda consulta da API filtra pela casa do usuário logado; item de outra casa responde 404.

## Alternativas
- **Tabela `List`:** só faria sentido com listas personalizadas, que ficaram fora do MVP.
- **Tabela de membros (muitos-para-muitos):** necessária só para mais de uma casa por pessoa, também fora do MVP.

## Consequências
- Menos tabelas e consultas mais simples.
- Suportar várias casas por pessoa no futuro exige migrar `User.household` para uma tabela de membros.
