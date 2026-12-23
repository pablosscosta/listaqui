# Decisões de arquitetura (ADRs)

Cada arquivo registra uma decisão: o contexto, o que foi decidido, as alternativas e as consequências.

| ADR | Decisão |
|---|---|
| [0001](0001-reescrita-no-mesmo-repositorio.md) | Reconstruir a fundação no mesmo repositório, mantendo o histórico |
| [0002](0002-stack.md) | Django + DRF no backend, React + TypeScript no frontend |
| [0003](0003-login-por-sessao.md) | Login por e-mail e senha com sessão do Django, sem JWT |
| [0004](0004-modelo-de-dados.md) | Uma casa por usuário e a lista como campo do item |
| [0005](0005-eu-compro-atomico.md) | "Eu compro" atômico com atualização condicional e 409 |
| [0006](0006-sincronizacao-por-consulta-periodica.md) | Lista recarregada a cada 10 s, sem tempo real |
| [0007](0007-pwa-com-leitura-offline.md) | PWA com leitura sem conexão; ações exigem conexão |
| [0008](0008-frontend-servido-pelo-django.md) | Frontend servido pelo Django, na mesma origem da API |
| [0009](0009-banco-sqlite.md) | SQLite, com caminho aberto para PostgreSQL |
| [0010](0010-hospedagem-pythonanywhere.md) | PythonAnywhere gratuito, sempre no ar |
| [0011](0011-css-proprio-e-identidade-visual.md) | CSS próprio com tokens e identidade "bilhete na geladeira" |
| [0012](0012-nome-do-item-sem-acento-e-sem-maiusculas.md) | Nome do item comparado sem maiúsculas e sem acentos, por uma chave normalizada |
| [0013](0013-build-do-frontend-no-ci.md) | Frontend compilado no CI e publicado na branch `frontend-dist`, lida pelo deploy |
| [0014](0014-pagina-sobre-separada-do-app.md) | Página de apresentação em `/sobre/`, estática e separada do bundle do app, no mesmo endereço |
| [0015](0015-excluir-conta-e-sair-da-casa.md) | Excluir a conta apaga a pessoa e mantém os itens da casa; a saída é uma regra só e a última pessoa apaga a casa |
| [0016](0016-backup-diario-feito-pelo-app.md) | Backup diário do SQLite feito pelo próprio app, sem tarefa agendada, com rotação por tipo de cópia |
| [0017](0017-feedback-dos-testadores-por-e-mail.md) | Feedback dos testadores por link `mailto:` no app, na `/sobre/` e na `/privacidade/`, sem guardar dado novo |
