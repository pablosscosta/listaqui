# 0016. Backup diário feito pelo próprio app

- **Status:** aceita
- **Data:** 2026-12-23

## Contexto
- O app vai ser aberto para pessoas desconhecidas, e o backup do SQLite só acontecia a cada deploy (issue #14). Uma semana sem deploy era uma semana sem cópia.
- A issue previa uma tarefa agendada do PythonAnywhere, mas contas gratuitas criadas depois de 15/01/2026 não têm tarefa agendada nem tarefa sempre ligada. A conta do Listaqui é de dezembro de 2026 ([ADR 0010](0010-hospedagem-pythonanywhere.md)).
- O plano gratuito tem 512 MiB de disco e um único processo web. O app aberto consulta a API a cada 10 s ([ADR 0006](0006-sincronizacao-por-consulta-periodica.md)).

## Decisão
- Um middleware (`core.middleware.DailyBackupMiddleware`) confere, depois de responder e no máximo a cada 10 minutos, se a última cópia diária tem mais de 24 h. Se tiver, faz uma cópia nova com a API de backup do SQLite (`sqlite3.Connection.backup`), que é consistente mesmo com o app gravando.
- Cada tipo de cópia tem a sua rotação, pelo nome do arquivo: `daily` (7), `deploy` (3) e `manual` (3, inclusive a feita antes de cada restauração). O deploy usa o mesmo código (`manage.py backup_db --kind deploy`).
- Uma trava de arquivo (`flock`) impede duas cópias ao mesmo tempo. A cópia é gravada com nome temporário e renomeada no fim, então uma cópia interrompida não entra na rotação nem apaga uma cópia boa.
- Uma falha no backup é registrada no log de erros e nunca chega à resposta de quem usa o app.
- A restauração (`manage.py restore_db <arquivo>`) confere a integridade da cópia e se ela é um banco do Listaqui (tem `django_migrations`), guarda o banco atual antes de trocar e nunca apaga o arquivo restaurado na rotação. Depois dela, o `migrate` atualiza o esquema.

## Alternativas
- **Tarefa agendada do PythonAnywhere:** não existe no plano gratuito para contas novas; o plano pago (Developer) custa fora do orçamento do projeto.
- **Cron do GitHub Actions chamando um endpoint protegido por token:** a cópia sairia todo dia mesmo sem acesso, mas o app ganharia um endpoint e um segredo para manter só para isso.
- **Só no deploy:** a frequência das cópias dependeria da frequência das mudanças no código, não da dos dados.
- **`cp` do arquivo:** com o app gravando, pode copiar um banco no meio de uma escrita.

## Consequências
- Num dia sem nenhum acesso não sai cópia, mas nesse dia o banco também não mudou.
- A requisição que faz a cópia demora um pouco mais, porque a cópia roda depois de montar a resposta e antes de devolvê-la. Com um banco de poucos MiB, leva milissegundos; se o banco crescer muito, a cópia precisa sair da requisição.
- As cópias têm e-mails e hashes de senha: a pasta é `700` e cada cópia `600`, sem depender das permissões do home.
- Como a rotação é por quantidade, um dado apagado fica nas cópias até saírem as próximas do mesmo tipo. Num período sem acessos, isso leva mais que sete dias; a página de privacidade diz isso.
- São até 13 cópias no disco. Abaixo de 30 MiB de banco, ocupam menos de 400 MiB; o `docs/deploy.md` traz o comando para conferir.
- As cópias ficam no mesmo servidor. Uma cópia fora dele continua manual (baixar pela aba **Files**).
- O backup só funciona com SQLite. Com PostgreSQL ([ADR 0009](0009-banco-sqlite.md)), o backup passaria a ser o do provedor do banco.
