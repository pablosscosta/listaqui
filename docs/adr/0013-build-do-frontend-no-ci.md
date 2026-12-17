# 0013. Build do frontend no CI, publicado na branch `frontend-dist`

- **Status:** aceita
- **Data:** 2026-12-17

## Contexto
O Django serve o frontend compilado ([0008](0008-frontend-servido-pelo-django.md)), então o deploy no PythonAnywhere ([0010](0010-hospedagem-pythonanywhere.md)) precisa do `frontend/dist`. O plano gratuito tem 512 MiB de disco e 100 segundos de CPU por dia, não traz Node instalado (só via nvm) e não tem SSH para enviar arquivos. Node, `node_modules` e o virtualenv juntos não cabem com folga nesse disco.

## Decisão
- No push na `main`, o workflow Frontend roda os testes e depois compila o frontend e publica o `dist/` como um commit único, sem histórico, na branch `frontend-dist` (push forçado).
- A mensagem do commit termina com o hash da árvore `frontend/` de onde o build saiu (`git rev-parse HEAD:frontend`).
- O `deploy/deploy.sh` busca a `main` e a `frontend-dist` e compara esse hash com o da `main` antes de mudar qualquer arquivo. Se forem diferentes, o build ainda não saiu e o deploy para sem mexer no site.

## Alternativas
- **Compilar no PythonAnywhere com nvm:** Node e `node_modules` ocupariam boa parte dos 512 MiB, e o build gastaria a cota de CPU do dia.
- **Versionar o `dist/` na `main`:** cada mudança no frontend traria arquivos gerados para os diffs e PRs, e daria para esquecer de recompilar.
- **Artefato do GitHub Actions ou release:** o artefato exige token no servidor para baixar; uma release por commit enche a página de releases.

## Consequências
- O servidor só precisa de git e Python; o build é o mesmo que passou nos testes do CI.
- Comparar pela árvore `frontend/`, e não pelo commit, deixa fazer deploy de mudanças só do backend sem novo build.
- O workflow Frontend ganha permissão de escrita no repositório, só no job de publicação.
- Depois de um merge que muda o frontend, o deploy precisa esperar o workflow terminar (o script avisa).
- A branch `frontend-dist` não deve ser protegida contra push forçado. Se for apagada, o workflow pode ser rodado à mão (`workflow_dispatch`).
