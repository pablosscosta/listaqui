# Vídeo de demonstração e prévia de link

Grava o app de verdade (o frontend compilado servido pelo Django, como em produção) com uma casa fictícia, conduzido pelo Playwright em duas telas ao mesmo tempo. Do mesmo script saem a captura do celular e a imagem da prévia de link.

## O que a gravação mostra

Casa "Apartamento 302", com Ana e Bruno ([`seed.py`](seed.py)):

- **Desktop, Bruno em casa** (1100×700): adiciona "Café" na lista de urgentes.
- **Celular, Ana no mercado** (390×720): o café aparece; ela toca em "Eu compro" e o desktop mostra "Ana vai comprar".
- Ana toca em "Comprei" e o desktop mostra o café riscado com "Ana comprou".

A lista é lida de novo a cada 10 s ([ADR 0006](../adr/0006-sincronizacao-por-consulta-periodica.md)). Para o vídeo não ter 10 s parados a cada passo, o script adianta o relógio da página com o `page.clock` do Playwright; o código do app roda sem mudança.

## Como as duas telas ficam distintas

As gravações são montadas num palco (`stage.mjs`): fundo escuro na cor tinta da marca, contrastando com o app claro, uma janela de navegador em volta do desktop, um aparelho em volta do celular e um rótulo acima de cada tela, dizendo o aparelho e quem está usando. O layout fica só nesse arquivo: dele saem a moldura (um SVG com "buracos" transparentes onde as telas aparecem) e as posições que o `ffmpeg` usa para encaixar cada gravação. Os rótulos usam a Atkinson Hyperlegible de `frontend/node_modules`.

## Como funciona

- O script compila o frontend (`npm run build`), cria um SQLite numa pasta temporária, roda as migrações e o `seed.py` e sobe o Django na porta 8020, para não conflitar com um servidor que você já tenha rodando. O banco de desenvolvimento não é tocado.
- A senha das contas fictícias só existe nesse banco temporário, apagado no fim.
- O navegador é o Google Chrome instalado no sistema (`channel: "chrome"`); o Playwright só precisa do ffmpeg dele para gravar.

## Regravar

Requisitos: Node 24, Google Chrome, o venv do backend em `backend/.venv` com as dependências instaladas, as dependências do `frontend/` instaladas e o `ffmpeg` no PATH.

```bash
cd docs/demo
npm install
npx playwright install ffmpeg   # só na primeira vez
npm run record
```

Para usar outro Python (por exemplo, o venv de outra pasta), defina `DEMO_PYTHON=/caminho/do/python`.

Saída:

| Arquivo | Uso |
| --- | --- |
| `docs/assets/demo.gif` | o palco em tamanho menor, no topo do README |
| `docs/assets/demo.mp4`, `demo.jpg` | o palco com as duas telas (1706×916), para o portfólio |
| `frontend/public/static/demo/demo.mp4`, `demo.jpg` | cópia do palco para a página `/sobre/` ([spec 0006](../specs/0006-pagina-sobre.md)); fica dentro de `frontend/` para o build depender só dessa pasta |
| `docs/assets/demo-desktop.mp4`, `demo-desktop.jpg` | vídeo e poster só do desktop |
| `docs/assets/demo-celular.mp4`, `demo-celular.jpg` | vídeo e poster só do celular |
| `docs/assets/celular.png` | captura do celular em 2x, no fim da história |
| `frontend/public/static/og-image.png` | prévia de link (1200×630, [`og.mjs`](og.mjs)), servida pelo Django em `/static/og-image.png` |

O Playwright fica só aqui, com `package.json` próprio: não entra nas dependências do app nem no CI. A imagem da prévia e o vídeo da página `/sobre/` ficam fora do cache do service worker (`globIgnores` e `globPatterns` em `frontend/vite.config.ts`), porque o app nunca os mostra.
