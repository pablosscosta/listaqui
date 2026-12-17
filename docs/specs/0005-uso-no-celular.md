# Spec 0005: Uso no celular (PWA)

- **Status:** implementada
- **Item do roadmap:** 5. Uso no celular (PWA) ([ADR 0007](../adr/0007-pwa-com-leitura-offline.md), [ADR 0008](../adr/0008-frontend-servido-pelo-django.md))

## Objetivo
A lista é aberta no mercado, onde o sinal some. Quem usa o Listaqui no celular instala o app na tela inicial e, sem conexão, continua lendo a lista como estava na última vez que carregou, sabendo que ela pode estar desatualizada. Sem conexão o app só lê; as limitações estão na seção própria.

O requisito é o padrão PWA (manifest, service worker, HTTPS), sem depender de um navegador: a leitura sem conexão vale para qualquer navegador moderno, e cada um oferece a instalação do seu jeito (Chrome, Edge e Samsung Internet pelo menu "Instalar app"; Safari no iPhone por "Adicionar à Tela de Início"; Firefox no Android por "Adicionar à tela inicial"; o Firefox no computador não instala PWAs). A validação é feita no Chrome, que tem as ferramentas de conferência (Lighthouse e painel Application); o Safari no iPhone é teste manual de instalação, registrado como não verificado se não houver um aparelho à mão. Uma ação tentada sem conexão avisa que não foi salva, em vez de ficar carregando para sempre ou sumir.

Deu certo quando:
- o navegador aceita o app como instalável (conferido no Chrome) e ele abre em tela cheia, com o ícone do alfinete;
- com o modo avião ligado, abrir o app instalado mostra a lista com o aviso "Sem conexão: mostrando a última versão.";
- tocar em "Eu compro" ou "Adicionar" sem conexão mostra um aviso de erro na hora, e nada muda na lista.

## Comportamento

### Instalação
- **Dado** o app aberto num navegador moderno (HTTPS ou `localhost`) **quando** o navegador lê o manifest **então** ele aceita o app como instalável: nome "Listaqui", ícones de 192 e 512 px (um deles "maskable"), `start_url` e `scope` na raiz, `display: standalone`, fundo e barra na cor papel `#FBF7EF`.
- **Dado** o app instalado **quando** a pessoa o abre pela tela inicial **então** ele abre na lista, sem a barra de endereço.
- **Dado** um iPhone **quando** a pessoa usa "Adicionar à Tela de Início" no Safari **então** o ícone é o alfinete em PNG (`apple-touch-icon`), não um print da página.
- Não há botão "Instalar" próprio: a instalação fica no menu do navegador (ver "Fora do escopo").

### Leitura sem conexão
- **Dado** que a lista já foi carregada uma vez com conexão **quando** a pessoa abre o app sem conexão **então** a tela da lista aparece com a última versão lida e, acima das abas, o aviso "Sem conexão: mostrando a última versão."
- **Dado** o app aberto com a lista na tela **quando** a conexão cai e a consulta de 10 s falha **então** a lista continua na tela, com o mesmo aviso no lugar do erro "Não deu para carregar as listas".
- **Dado** o aviso na tela **quando** a conexão volta e a próxima consulta dá certo (no intervalo de 10 s ou ao voltar para o app) **então** o aviso some e a lista é atualizada, sem recarregar a página.
- **Dado** que a lista nunca foi carregada neste aparelho (ou a pessoa saiu da conta) **quando** abre o app sem conexão **então** aparece "Sem conexão com o servidor." e o botão "Tentar de novo", como hoje.
- **Dado** que a pessoa saiu da conta **quando** alguém abre o app sem conexão no mesmo aparelho **então** nem a sessão nem a lista anterior aparecem: sair apaga a cópia guardada.
- A tela "Casa" (membros e convite) não fica guardada: sem conexão, ela mostra o erro de hoje.

### Ações sem conexão (só leitura)
- **Dado** o app sem conexão **quando** a pessoa toca em qualquer ação que grava (Adicionar, salvar no painel, Mover, Remover, Eu compro, Desistir, Comprei, Limpar comprados) **então** a requisição falha na hora e aparece o aviso de erro "Sem conexão: a mudança não foi salva." no lugar onde aquela ação já mostra erros hoje. O botão volta a ficar ativo e o texto digitado continua no campo.
- **Dado** o app sem conexão **quando** a pessoa toca em "Sair" **então** aparece "Sem conexão com o servidor.", a sessão continua e a cópia guardada não é apagada (sair não é uma mudança da lista; ajuste feito na implementação).
- Hoje o TanStack Query, ao ver o navegador offline, **pausa** a mutação: o botão fica em "Adicionando…" sem aviso e a mudança vai sozinha quando a conexão volta, talvez muito depois. Esse é o "falhar em silêncio" que esta spec remove: leituras e escritas usam `networkMode: "always"` (`frontend/src/queryClient.ts`). Para as leituras, isso também deixa o service worker responder com a cópia mesmo quando o navegador se diz offline.
- Os botões não ficam desabilitados quando o aviso está na tela: um botão apagado não explica nada, e o sinal pode ter voltado antes da próxima consulta.
- Nenhuma escrita (`POST`, `PUT`, `PATCH`, `DELETE` em `/api/`) passa pelo cache do service worker; ela vai à rede ou falha.

### Atualização do app
- **Dado** um deploy novo **quando** a pessoa abre o app com conexão **então** o service worker novo é instalado e assume na hora, sem pergunta; a tela passa a usar a versão nova na próxima abertura. Para uma lista de compras, não existe estado que se perca com isso.

### O que não muda
- Com conexão, tudo funciona como nas specs 0001 a 0004: a lista é lida da rede a cada 10 s, e o cache só é usado quando a rede falha.
- Login, CSRF, o formato de erro e o isolamento por casa não mudam. O cache guarda só respostas `200` de `GET /api/session/` e `GET /api/items/` (com as páginas seguintes).
- Em desenvolvimento (`npm run dev`), não há service worker: ele só existe no build.

## Contrato

### API (backend)
Sem rota nova na API e sem migração. Mudam as rotas do frontend servidas pelo Django:

| Rota | O que responde | Por quê |
|---|---|---|
| `GET /sw.js` | `frontend/dist/sw.js`, `Content-Type: text/javascript`, `Cache-Control: no-cache` | O service worker precisa estar na raiz para controlar todas as páginas (`scope: /`). Hoje essa rota cairia no `frontend_index` e devolveria o `index.html`. `no-cache` faz o navegador conferir a versão nova a cada abertura. |
| `GET /manifest.webmanifest` | `frontend/dist/manifest.webmanifest`, `Content-Type: application/manifest+json` | Mesmo motivo: hoje cairia no `index.html`. |
| Sem build | 404 nas duas | Diferente do `index.html` (503 com explicação): o navegador só precisa saber que não existe. |

Os ícones ficam em `frontend/public/static/icons/` e saem em `/static/icons/...`, servidos pelo WhiteNoise como o `favicon.svg`. Foram gerados uma vez a partir do `favicon.svg`, desenhados pelo Chrome sem interface (`google-chrome --headless --screenshot`): 192 e 512 com o alfinete sobre fundo transparente; 512 maskable e 180 (Apple) com o alfinete a cerca de 60% sobre o fundo papel, dentro da área segura do recorte.

### Service worker (frontend)
Gerado pelo `vite-plugin-pwa` no modo `injectManifest`: um arquivo curto `frontend/src/sw.ts` usando os módulos do Workbox.
- **Shell em cache (precache):** `index.html`, JS, CSS, fontes e ícones do build. Navegações fora de `/api/`, `/admin/` e `/static/` respondem com o `index.html` guardado, para o app abrir sem conexão em qualquer rota.
- **Leitura da lista:** `GET /api/session/` e `GET /api/items/` usam "rede primeiro, cache se falhar" (ADR 0007), guardando só respostas `200`.
- **Marca de origem:** quando a resposta vem do cache porque a rede falhou, o service worker acrescenta o cabeçalho `X-Listaqui-From-Cache: 1`. É o sinal que a tela usa para mostrar o aviso. Sem ele, a tela não teria como saber que a lista é antiga: a resposta guardada parece uma resposta normal.
- **Quando a cópia é apagada** (`caches.delete`, pela própria página): ao sair; ao entrar ou criar conta, porque uma sessão anterior pode ter expirado sem "Sair"; e quando o servidor responde 401 em `/api/session/`, para o app não abrir logado sem sinal depois que a sessão acabou. Uma leitura que já estava a caminho na hora de sair pode guardar a lista de novo; sem a cópia da sessão ela não aparece, e o próximo login a apaga (achados da auditoria). Se o navegador falhar ao apagar, o erro vai para o console e o login ou a saída continuam.
- **Registro e atualização:** o `main.tsx` registra `/sw.js` só no build; o `sw.ts` chama `skipWaiting` e `clientsClaim`, que é a atualização automática pedida acima.
- **Rede lenta:** a leitura espera a rede por até 5 s (`networkTimeoutSeconds`) antes de usar a cópia, para o caso de sinal que conecta mas não traz dados.

### Telas
- **Aviso de sem conexão:** "Sem conexão: mostrando a última versão." fica na tela da lista, abaixo do título da casa e acima das abas. Usa o estilo de erro de `docs/marca.md` (círculo tomate com "!", texto tomate em negrito, sem caixa), com `role="status"` para ser lido uma vez quando aparece, sem interromper.
- **Ações:** o erro de rede de qualquer ação usa o texto "Sem conexão: a mudança não foi salva.", no lugar de erro que cada ação já tem (campo de adicionar, painel, aviso da lista).
- **Responsividade:** o aviso quebra linha em 320 px sem cortar o texto; conferido em 320, 768, 1024 e 1440 px.

## Limitações
Sem conexão, o app **lê** a lista; ele não funciona por inteiro. Estes pontos vão também para o README:
1. **Só leitura.** As ações avisam que a mudança não foi salva; editar sem conexão está fora do MVP (ADR 0007).
2. **Só a lista.** A tela "Casa" mostra erro sem conexão.
3. **Última versão lida naquele aparelho, não a atual.** O que outro membro fez depois da queda do sinal não aparece, então a compra em dobro ainda pode acontecer; o aviso existe para deixar isso claro.
4. **Precisa ter carregado antes.** Sem nenhuma leitura com conexão naquele aparelho, não há o que mostrar. Na primeira visita, a cópia é guardada na primeira leitura depois que o service worker assume, segundos após abrir.
5. **Sair apaga a cópia**, e entrar também. De propósito, para a próxima pessoa no mesmo aparelho não ver a lista.
6. **O navegador pode apagar a cópia** (pouco espaço, ou o Safari com site pouco usado; o app instalado na tela inicial costuma ser poupado). Isso não depende do app.
7. **Lista com mais de 100 itens** (mais de uma página): sem conexão, ela só aparece se todas as páginas estiverem guardadas; se faltar uma, aparece o erro de carregar. Com 100 itens por página, é improvável numa lista de compras.

## Critérios de aceite
- [x] O build gera `sw.js` e `manifest.webmanifest`, e o Django os serve em `/sw.js` e `/manifest.webmanifest` com o tipo certo (testado no backend, inclusive o 404 sem build).
- [x] O Lighthouse (ou o painel Application do DevTools) mostra o app como instalável, sem erro no manifest.
- [x] Com o DevTools em "Offline", recarregar a lista mostra a última versão com o aviso; ao voltar para "Online", o aviso some sozinho em até 10 s.
- [x] Sem conexão, cada ação mostra "Sem conexão: a mudança não foi salva." e não fica carregando (testado no frontend com a rede falhando).
- [x] Depois de "Sair", o app aberto sem conexão não mostra a sessão nem a lista anteriores.
- [x] Nenhuma requisição de escrita é respondida pelo cache.
- [x] O que não pode mudar: com conexão, a lista continua vindo da rede, e todos os testes das specs 0001 a 0004 passam.
- [x] Cobertura de 70% ou mais nos dois lados; lint, testes e build passando.

## Fora do escopo
- Editar sem conexão e sincronizar depois: fora do MVP (ADR 0007).
- Botão "Instalar" próprio (`beforeinstallprompt`): o menu do navegador já resolve, e o evento não existe no iPhone.
- Tela "Casa" sem conexão: pouca utilidade no mercado.
- Aviso "Versão nova disponível": com `autoUpdate`, a versão nova entra sozinha.
- Notificações push: fora do MVP.

## Decisões (aprovadas com a spec)
1. **`injectManifest`:** o service worker é um `src/sw.ts` curto com os módulos do Workbox, ainda pelo `vite-plugin-pwa`, para marcar a resposta que veio do cache (o `navigator.onLine` falha quando o celular diz ter sinal mas os dados não passam). Registrado numa nota na ADR 0007.
2. **Texto das ações sem conexão:** "Sem conexão: a mudança não foi salva." O "Sem conexão com o servidor." continua na abertura do app sem nada guardado.
3. **Estilo do aviso de sem conexão:** o de erro (tomate), por mudar o que a pessoa pode fazer.
4. **Ícones:** PNGs gerados uma vez a partir do `favicon.svg` e versionados, sem o `@vite-pwa/assets-generator`.
5. **Teste no celular:** Android com depuração USB e `adb reverse tcp:8000 tcp:8000` abrindo `localhost:8000`; se não for prático, a validação local fica no DevTools e o celular de verdade vai para o deploy.
