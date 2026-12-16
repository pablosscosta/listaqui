# 0008. Frontend servido pelo Django, na mesma origem da API

- **Status:** aceita
- **Data:** 2026-12-16

## Contexto
O login por sessão ([0003](0003-login-por-sessao.md)) e a proteção CSRF são mais simples quando frontend e API estão no mesmo domínio: sem CORS, sem cookies entre sites. A hospedagem escolhida roda um app web só.

## Decisão
- O `npm run build` gera `frontend/dist/` com `index.html` e os arquivos em `dist/static/`.
- O Django serve os arquivos estáticos com WhiteNoise (`STATICFILES_DIRS`) e devolve o `index.html` para qualquer rota fora de `api/`, `admin/` e `static/`, deixando a navegação para o React.
- Em desenvolvimento, o Vite roda separado e faz proxy de `/api` e `/admin` para o Django.

## Alternativas
- **Frontend em hospedagem estática separada (Netlify, Render Static):** domínios diferentes exigiriam CORS e cookies `SameSite=None`; no Netlify, ainda consumiria os créditos compartilhados com o portfólio.

## Consequências
- Um deploy só e nenhuma configuração de CORS.
- Sem o build, a rota do frontend responde 503 explicando o que rodar.
- O deploy precisa do frontend compilado antes do `collectstatic`.
