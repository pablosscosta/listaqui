# Roadmap

## Fundação
- [x] Estrutura do backend (Django 6, usuário por e-mail, formato único de erro) e do frontend (React + TS), lint, testes com cobertura de 70% e CI.

## MVP

- [x] **1. Conta e sessão** ([ADR 0003](adr/0003-login-por-sessao.md), [spec 0001](specs/0001-conta-e-sessao.md))
  - Cadastro com nome de exibição, e-mail e senha; login e logout.
  - A sessão continua depois de recarregar a página ou fechar o app; só termina ao sair.
  - Sem login, a API responde 401 no formato padrão de erro.

- [x] **2. Casa compartilhada** ([ADR 0004](adr/0004-modelo-de-dados.md), [spec 0002](specs/0002-casa-compartilhada.md))
  - Depois do cadastro, a pessoa cria uma casa ou entra numa existente por link de convite.
  - Todos os membros veem as mesmas listas; ninguém de fora da casa vê ou altera os dados dela (testado na API: 404 para dados de outra casa).
  - A tela da casa mostra os membros e permite gerar um novo convite, invalidando o anterior.

- [x] **3. Lista do mês e lista de urgentes** ([spec 0003](specs/0003-listas.md))
  - Cada casa tem as duas listas desde a criação.
  - Qualquer membro adiciona, edita e remove itens (nome e observação opcional).
  - Dá para mover um item de uma lista para a outra.
  - Item repetido na mesma lista é avisado ("Café já está na lista").

- [x] **4. "Eu compro" → "Comprei"** ([ADR 0005](adr/0005-eu-compro-atomico.md), [ADR 0006](adr/0006-sincronizacao-por-consulta-periodica.md), [spec 0004](specs/0004-eu-compro.md))
  - Num item pendente, "Eu compro" faz todos verem "Ana vai comprar".
  - Só uma pessoa assume cada item; a segunda recebe "Ana já ficou com esse item." (409, garantido no servidor).
  - Quem assumiu pode desistir (volta a pendente) ou marcar "Comprei" (fica riscado até "Limpar comprados").
  - A lista se atualiza ao abrir o app, ao voltar para ele e a cada 10 s com ele aberto.

- [x] **5. Uso no celular (PWA)** ([ADR 0007](adr/0007-pwa-com-leitura-offline.md), [spec 0005](specs/0005-uso-no-celular.md))
  - Instalável na tela inicial; layout pensado primeiro para o celular.
  - Sem sinal, a lista aparece na última versão carregada, com o aviso "Sem conexão: mostrando a última versão".
  - Ações sem conexão avisam em vez de falhar em silêncio.

## Lançamento
- [x] Deploy no PythonAnywhere com script versionado ([ADR 0010](adr/0010-hospedagem-pythonanywhere.md)), no ar em https://pablosscosta.pythonanywhere.com. `DJANGO_NUM_PROXIES=1`: só o balanceador do PythonAnywhere fica na frente do Django, conferido em produção. Passo a passo em [`deploy.md`](deploy.md).
- [x] Apresentação: topo do README com o vídeo do "Eu compro" em dois aparelhos, prévia de link (Open Graph) e card do portfólio. A demo é só o vídeo, gravado por script com dados fictícios ([`demo/`](demo/README.md)): uma conta de demonstração compartilhada exporia o que um visitante escreve aos outros, e o "Eu compro" só aparece com duas pessoas.

- [x] Página de apresentação em `/sobre/`, para quem chega pelo portfólio: vídeo do "Eu compro", o que o app faz com recortes da interface, como usar, stack e chamadas para o app ([ADR 0014](adr/0014-pagina-sobre-separada-do-app.md), [spec 0006](specs/0006-pagina-sobre.md)).

## Fora do MVP
Editar sem conexão e sincronizar depois, notificações push, mais de uma casa por pessoa, listas personalizadas, categorias por corredor, preços e histórico, recuperação de senha por e-mail, login social e app nativo.
