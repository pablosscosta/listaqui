# 0005. "Eu compro" atômico com atualização condicional

- **Status:** aceita
- **Data:** 2026-12-16

## Contexto
O objetivo do app é evitar compra em dobro. Duas pessoas podem tocar em "Eu compro" no mesmo item quase ao mesmo tempo. Ler o status e depois gravar ("consultar e depois atualizar") deixaria as duas passarem.

## Decisão
Assumir um item é um único `UPDATE ... SET status='claimed', claimed_by=? WHERE id=? AND status='pending'` (no ORM: `filter(...).update(...)`). Se nenhuma linha for atualizada, a API responde **409** com o nome de quem já assumiu. Desistir e marcar como comprado seguem o mesmo padrão, condicionados ao estado e ao dono atual.

## Alternativas
- **`select_for_update`:** também resolve, mas trava a linha e no SQLite trava o banco inteiro; a atualização condicional é mais simples e funciona igual no SQLite e no PostgreSQL.
- **Checar só no frontend:** não protege contra duas requisições simultâneas.

## Consequências
- A regra é garantida pelo banco, não pelo tempo de resposta.
- É obrigatório um teste que simule a disputa (duas tentativas sobre o mesmo item, a segunda recebe 409).
