# Spec 0006: Página "Sobre o Listaqui"

- **Status:** implementada
- **Item do roadmap:** Lançamento: página de apresentação em `/sobre/` ([ADR 0008](../adr/0008-frontend-servido-pelo-django.md))

## Objetivo
Quem chega pelo portfólio cai hoje direto na tela de login e não sabe o que é o Listaqui. A página `/sobre/` explica o projeto para essa pessoa: o problema, o que o app faz, o vídeo do "Eu compro" em dois aparelhos, como usar, as decisões técnicas e os links para o app e o repositório. O portfólio passa a apontar para ela.

O app continua na raiz `/`, que é o link enviado a quem vai testar. Nada muda para quem entra por ali.

Deu certo quando:
- `https://pablosscosta.pythonanywhere.com/sobre/` abre a página sem login, com o vídeo tocando no celular e no computador;
- colar o link `/sobre/` numa conversa mostra a prévia com o título e o texto próprios da página;
- a página não carrega o JavaScript do app (React, roteador, consultas à API).

## Comportamento

### Acesso
- **Dado** uma pessoa sem login **quando** abre `/sobre/` **então** vê a página completa, sem redirecionar para `/entrar`.
- **Dado** uma pessoa logada **quando** abre `/sobre/` **então** vê a mesma página (ela não depende da sessão).
- **Dado** o endereço sem a barra final (`/sobre`) **quando** a pessoa o abre **então** é redirecionada para `/sobre/` (301).
- **Dado** qualquer outro endereço fora de `api/`, `admin/`, `static/` e `sobre/` **quando** a pessoa o abre **então** recebe o `index.html` do app, como hoje.
- **Dado** que o frontend não foi compilado (desenvolvimento só com o Django) **quando** alguém abre `/sobre/` **então** recebe 503 com a mesma mensagem que a raiz já mostra nesse caso.

### Conteúdo, nesta ordem
Quem chega pelo portfólio entende o projeto em poucos segundos olhando, não lendo: o vídeo vem no topo, cada funcionalidade é mostrada com um recorte da própria interface do app e cada parte tem no máximo uma linha de texto. A estrutura segue a landing page do Jukebox Hub, com texto próprio. O tom segue `docs/marca.md`: claro e objetivo, sem frases de efeito nem slogans.

1. **Topo:** logo (alfinete) e nome "Listaqui"; a frase de posicionamento de `docs/marca.md`; botões "Abrir o Listaqui" (`/`) e "Criar conta" (`/criar-conta`); logo abaixo, o vídeo do "Eu compro" em dois aparelhos, com uma legenda curta dizendo que os dados são fictícios.
2. **O que o app faz:** quatro blocos, cada um com um recorte da interface do app, feito em HTML e CSS com as mesmas cores dele, um título e uma linha:
   - **Duas listas:** as abas "Urgentes" e "Mensal" com o contador;
   - **Eu compro:** um item com "Ana vai comprar" em mostarda;
   - **Comprei:** o item riscado com "✓ Ana comprou" em folha;
   - **Sem sinal:** o aviso "Sem conexão: mostrando a última versão.".
3. **Como usar:** três passos numerados, uma linha cada: criar a conta; criar a casa; mandar o link de convite para quem mora junto.
4. **Decisões técnicas:** a stack em etiquetas (Django 6, Django REST Framework, React 19, TypeScript, PWA, SQLite) e uma lista curta de pontos técnicos básicos, sem citar ADRs: API e app no mesmo endereço; login com sessão e CSRF; o servidor garante que só uma pessoa assume cada item; atualização a cada 10 s; instalável e com leitura sem conexão; testes automáticos no CI. No fim, o link "Código no GitHub".
5. **Chamada final:** "Abrir o Listaqui" (`/`) e "Criar conta" (`/criar-conta`), com os limites que quem testa precisa saber, em letra menor: não há recuperação de senha por e-mail; cada pessoa participa de uma casa; sem sinal, o app só lê a lista; é um projeto de portfólio, em hospedagem gratuita.
6. **Rodapé:** "Projeto de portfólio de Pablo Costa", com links para o portfólio e para o código no GitHub.

Os recortes da interface são ilustração: leitores de tela leem só o título e a linha de cada bloco.

### Vídeo
- **Dado** a página aberta **quando** ela carrega **então** o vídeo começa sozinho, sem som e em repetição (`autoplay muted loop playsinline`), com controles para pausar. São 350 kB, menos que o JavaScript do app; se o navegador bloquear a reprodução automática (economia de dados), aparece a capa com o botão de play.
- **Dado** o vídeo **quando** o navegador pede um trecho do arquivo (iPhone/Safari exige) **então** o servidor responde em partes (206); o WhiteNoise já faz isso.
- **Dado** um leitor de tela **quando** chega ao vídeo **então** lê uma descrição do que ele mostra.

### PWA
- **Dado** uma pessoa que já usou o app (service worker instalado) **quando** abre `/sobre/` **então** recebe a página de apresentação, nunca o `index.html` do app.
- **Dado** o service worker do app **quando** ele é instalado **então** não guarda a página `/sobre/` nem o vídeo no cache: a página é de quem visita, não de quem usa o app.
- A página não registra o service worker e não tem link para o manifest: instalar o app é pela raiz.

### Telas
- Mobile-first: começa em 320 px e é conferida em 320, 768, 1024 e 1440 px, sem rolagem lateral. Botões com altura mínima `--tap-target`.
- Cores, espaçamentos, raios e fonte vêm de `frontend/src/styles/tokens.css` e da Atkinson Hyperlegible já usada no app.

## Contrato

### Rotas (Django)
| Rota | Resposta |
|---|---|
| `GET /sobre/` | 200, `frontend/dist/sobre/index.html`; 503 se o frontend não foi compilado |
| `GET /sobre` | 301 para `/sobre/` |
| `GET /`, `/entrar`, `/qualquer-coisa` | `index.html` do app, como hoje |

Sem mudança na API.

### Build (Vite)
- `frontend/sobre/index.html` vira uma segunda entrada do build (`build.rolldownOptions.input`, Vite 8), gerando `dist/sobre/index.html`. O CSS dela sai em `dist/static/assets/`, separado do bundle do app.
- A página é HTML e CSS, sem JavaScript.
- O vídeo e a capa ficam em `frontend/public/static/demo/` (o script `docs/demo/record.mjs` passa a gravar lá também). Assim o build depende só de `frontend/`, e o conferidor do `deploy/deploy.sh`, que compara o hash da árvore `frontend/`, continua valendo.
- O job `publish` do workflow Frontend publica `dist/` inteiro; nada muda nele nem no `deploy.sh`.

### Prévia de link (em `frontend/sobre/index.html`)
- `og:url` e `canonical`: `https://pablosscosta.pythonanywhere.com/sobre/`.
- `og:title`: "Listaqui: sobre o projeto"; `og:description`: texto próprio para quem vem do portfólio (o que é e como foi feito, em uma frase).
- Imagem: a mesma `og-image.png` (1200×630) do app.

## Critérios de aceite
- [ ] `/sobre/` responde 200 sem login e mostra as seis partes acima, na ordem; `/sobre` redireciona para `/sobre/`.
- [ ] `/`, `/entrar`, `/criar-conta` e um endereço inexistente continuam recebendo o `index.html` do app (teste no backend).
- [ ] "Abrir o Listaqui" leva a `/` e "Criar conta" a `/criar-conta`, no topo e no fim.
- [ ] A página não cita ADRs; o link do repositório aponta para o GitHub do projeto (teste no frontend).
- [ ] A prévia de link de `/sobre/` tem `og:url`, título e descrição próprios e a imagem com URL absoluta (teste no frontend).
- [ ] O build gera `dist/sobre/index.html` sem nenhum `<script>`; o bundle do app não muda de tamanho de forma relevante.
- [ ] O service worker não serve o app em `/sobre/` (denylist testada) e não guarda a página nem o vídeo.
- [ ] O vídeo toca no Chrome; no Safari do iPhone, verificado se houver aparelho, ou registrado como não verificado.
- [ ] Conferida em 320, 768, 1024 e 1440 px, sem rolagem lateral.
- [ ] Cobertura de pelo menos 70% nos dois lados; lint, testes e build passando.
- [ ] **Não muda:** a raiz `/` e todas as telas do app, o manifest, o `index.html` do app e a prévia de link da raiz.

## Fora do escopo
- Link para `/sobre/` dentro do app (por exemplo, na tela Entrar): mudaria o que vê quem entra pela raiz; fica para depois, se fizer sentido.
- Imagem de prévia própria da página: a do app já mostra o produto; uma nova pediria mudar o `og.mjs`.
- Versão em inglês da página.
- Conta de demonstração compartilhada: descartada na apresentação (exporia o que um visitante escreve aos outros).
- Trocar o link no portfólio: é outro repositório, feito pelo Pablo depois do deploy.

## Decisões tomadas
- **Vídeo:** o do palco (`demo.mp4`, as duas telas lado a lado) em todas as larguras, aprovado pelo Pablo.
- **Reprodução automática:** o vídeo toca sozinho para a página ser entendida olhando. Ele não tem som e tem controles para pausar (WCAG 2.2.2). Sem JavaScript, a página não desliga a reprodução para quem pede menos movimento no sistema; fica registrado como limite aceito.
- **ADR:** registrada como [ADR 0014](../adr/0014-pagina-sobre-separada-do-app.md).
