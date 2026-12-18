# 0014. Página de apresentação em `/sobre/`, estática e separada do app

- **Status:** aceita
- **Data:** 2026-12-18

## Contexto
Quem chega pelo portfólio cai na tela de login e não sabe o que é o Listaqui. O app precisa continuar na raiz `/`, que é o link enviado a quem vai testar. A página de apresentação não exige login, precisa de prévia de link própria e deve abrir rápido no celular. Não há orçamento fora dos planos gratuitos, e o Netlify é reservado ao portfólio.

## Decisão
- A página fica no mesmo endereço do app, em `/sobre/`, servida pelo Django como o resto do frontend ([0008](0008-frontend-servido-pelo-django.md)): `/sobre` redireciona para `/sobre/`, e o catch-all do app deixa esse caminho de fora.
- Ela é uma segunda entrada do build do Vite (`frontend/sobre/index.html`), só com HTML e CSS. Usa os tokens e a fonte do app e não carrega o JavaScript dele.
- O vídeo da demonstração fica em `frontend/public/static/demo/`, para o build depender só de `frontend/`, a pasta cujo hash o deploy confere ([0013](0013-build-do-frontend-no-ci.md)).
- O service worker não abre o app em `/sobre/` e não guarda a página nem o vídeo no cache ([0007](0007-pwa-com-leitura-offline.md)).

## Alternativas
- **Rota dentro do React:** a página carregaria todo o JavaScript do app (cerca de 100 kB gzip) e a prévia de link seria a mesma da raiz, porque o `index.html` é um só.
- **Outra hospedagem (Netlify, GitHub Pages):** seria mais um deploy e mais um endereço para manter, e no Netlify os créditos são divididos com o portfólio.
- **Trocar a raiz pela apresentação e mover o app:** mudaria o link que quem testa já recebeu e o `start_url` do PWA instalado.

## Consequências
- Um deploy só publica o app e a página, e os botões da página levam ao app sem trocar de domínio.
- A página não tem interação. Se um dia precisar, o JavaScript entra só nela, sem passar pelo bundle do app.
- O vídeo existe em dois lugares (`docs/assets/` e `frontend/public/static/demo/`); o `docs/demo/record.mjs` grava os dois.
- Quem já tinha o service worker antigo pode ver o app uma vez em `/sobre/`, até o navegador baixar o `sw.js` novo; recarregar resolve.
