# 0007. PWA com leitura sem conexão

- **Status:** aceita
- **Data:** 2026-12-16

## Contexto
A lista é usada no celular, muitas vezes dentro do mercado, onde o sinal é ruim. Sincronizar edições feitas sem conexão (fila, conflitos) é a parte mais complexa do problema e ficou fora do MVP.

## Decisão
- O app é um PWA instalável (manifest e ícones), com o service worker gerado pelo `vite-plugin-pwa` (Workbox).
- O shell do app fica em cache; as respostas de leitura da lista usam "rede primeiro, cache se falhar". Sem conexão, a lista aparece na última versão, com a faixa "Sem conexão: mostrando a última versão".
- Ações (adicionar, "Eu compro", "Comprei") exigem conexão; sem ela, o botão avisa em vez de falhar em silêncio.

## Alternativas
- **Service worker escrito à mão:** muitas armadilhas de cache e atualização sem ganho.
- **Edição offline com fila de sincronização:** maior valor no mercado, mas exige resolver conflitos; candidata a depois do MVP.
- **Sem PWA:** a lista sumiria justamente onde ela é mais usada.

## Consequências
- Dependência nova (`vite-plugin-pwa`) no frontend.
- O service worker precisa ser servido na raiz do site para controlar todas as páginas (configuração junto com [0008](0008-frontend-servido-pelo-django.md)).

## Nota (2026-12-17, spec 0005)
O service worker usa o modo `injectManifest` do `vite-plugin-pwa`: um `frontend/src/sw.ts` curto com os módulos do Workbox, em vez do arquivo gerado por inteiro (`generateSW`). O motivo é marcar a resposta que veio do cache (cabeçalho `X-Listaqui-From-Cache`), que é o que mostra a faixa "Sem conexão". Detectar pelo `navigator.onLine` falharia quando o celular diz ter sinal, mas os dados não passam. A decisão de usar o Workbox pelo plugin, e não um service worker escrito à mão, continua.

## Nota (2026-12-21, issue #28)
O service worker abre o app sem conexão só nas rotas do app (`frontend/src/pwa/navigation.ts`), e qualquer outro endereço vai ao servidor. Antes era o contrário: abria o app em tudo, menos numa lista de caminhos do servidor. Essa lista quebrou quando o admin passou a morar num caminho definido por `DJANGO_ADMIN_PATH` (spec 0007), que não pode aparecer no `sw.js` público. O custo é que, sem conexão, um endereço que não é do app mostra o erro do navegador. Um teste lê as rotas do `App.tsx` e confere que cada uma abre o app.
