# 0012. Nome do item comparado sem maiúsculas e sem acentos, por uma chave normalizada

- **Status:** aceita
- **Data:** 2026-12-17

## Contexto
- A [ADR 0004](0004-modelo-de-dados.md) definiu nome único por casa e lista entre itens não comprados, "sem diferenciar maiúsculas", com `Lower(name)` no banco.
- Na pressa, no mercado, as pessoas escrevem "cafe" para "Café". Para o aviso de repetido servir de verdade, acento também não pode contar.
- O `LOWER` do SQLite (banco do projeto, [ADR 0009](0009-banco-sqlite.md)) só converte letras ASCII: nem "CAFÉ" e "café" ele iguala. Tirar acento no banco exige `unaccent`, que é extensão do PostgreSQL.
- A regra precisa valer também quando dois pedidos chegam no mesmo instante, então tem que estar no banco, não só na API.

## Decisão
- O item ganha o campo `name_key`: o nome sem espaços nas pontas, sem acentos e em minúsculas (`unicodedata.normalize("NFKD")`, descarta os acentos, `casefold()`). "  CAFÉ " e "cafe" viram `cafe`.
- O `save()` do modelo calcula `name_key` sempre, inclusive quando salva só alguns campos.
- A restrição única passa a ser `(household, list, name_key)` entre itens não comprados, no lugar de `Lower(name)`. Substitui só essa regra da ADR 0004; o resto dela continua valendo.
- A API procura o repetido pela mesma chave, para a mensagem citar o nome como está anotado ("Café já está na lista."). O `IntegrityError` da restrição cobre a corrida e vira o mesmo 409.
- O nome continua gravado como a pessoa escreveu: a chave só serve para comparar.

## Alternativas
- **Tirar o acento só na API:** sem coluna nova, mas dois envios ao mesmo tempo ("cafe" e "café") passariam, porque para o banco seriam nomes diferentes.
- **`Lower(name)` com `casefold()` na API (versão anterior desta entrega):** não trata acentos, e no SQLite nem maiúsculas acentuadas.
- **`unaccent` no banco:** só existe no PostgreSQL; o projeto roda em SQLite.

## Consequências
- A regra vale igual no SQLite e no PostgreSQL, garantida pelo banco.
- Uma coluna a mais, que só fica certa se o nome for salvo pelo modelo. Atualização em massa do nome (`QuerySet.update(name=...)`) passaria por cima do cálculo: está proibida para o nome, e um teste confere que salvar só o `name` atualiza a chave.
- A chave tem até 120 caracteres, porque `casefold()` pode aumentar o texto ("ß" vira "ss") e o PostgreSQL confere o tamanho.
- A mesma chave serve depois para ligar o que foi digitado à grafia certa ("cafe" → "Café") e às sugestões de itens, ideias registradas fora do escopo da [spec 0003](../specs/0003-listas.md).
