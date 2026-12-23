# Deploy no PythonAnywhere

O Listaqui roda num app web gratuito do PythonAnywhere ([ADR 0010](adr/0010-hospedagem-pythonanywhere.md)): o Django serve a API e o frontend compilado no mesmo endereço, `https://<usuario>.pythonanywhere.com`. O frontend é compilado no GitHub Actions e chega ao servidor pela branch `frontend-dist` ([ADR 0013](adr/0013-build-do-frontend-no-ci.md)). Cada atualização é um comando no console: `bash ~/listaqui/deploy/deploy.sh`.

## O que o plano gratuito oferece

Conferido na documentação do PythonAnywhere em 17/12/2026 (páginas de preços, *Free accounts features*, *Python versions*, *Node*, *Web app client IP addresses*, *HTTPS setup*, *Reload web app* e o post do blog de 15/12/2025 sobre as mudanças no plano gratuito). Tarefas agendadas, disco, logs e validade conferidos de novo em 23/12/2026 (*Scheduled tasks*, *Disk quota*, *Internal server error* e o mesmo post).

| Item | Plano gratuito | Efeito no Listaqui |
|---|---|---|
| App web | 1, com 1 processo, em `<usuario>.pythonanywhere.com` | Sem domínio próprio. Um processo basta para uma casa. |
| Validade | O app para depois de 1 mês sem renovação (eram 3 meses até 15/12/2025) | O PythonAnywhere avisa por e-mail e o repositório abre uma issue de lembrete; ver [Renovação](#renovação). Nada é apagado. |
| Disco | 512 MiB | Código, virtualenv, banco e até 13 cópias do banco cabem; Node e `node_modules` não caberiam junto. |
| CPU | 100 s por dia nos consoles | O deploy gasta poucos segundos; compilar o frontend aqui gastaria a cota. |
| Python | 3.12 e 3.13 na imagem de sistema `innit` | O projeto usa 3.12. |
| Node | Não vem instalado; só via nvm | O build fica no CI. |
| Banco | Sem MySQL e sem PostgreSQL para contas novas | SQLite em disco ([ADR 0009](adr/0009-banco-sqlite.md)). |
| Tarefas agendadas | Não há para contas criadas depois de 15/01/2026 (só as antigas têm 1 diária) | O próprio app faz a cópia diária do banco ([ADR 0016](adr/0016-backup-diario-feito-pelo-app.md)). |
| Logs | Erros, acessos e servidor, ligados na aba **Web** em **Log files** | O tempo de guarda não está na documentação. Em 23/12/2026, seis dias depois do primeiro deploy, só o log de acessos tinha sido rotacionado (um `access.log.1`); ver [Logs](#logs). |
| Internet de saída | Só sites de uma lista liberada (GitHub e PyPI estão nela) | `git fetch` e `pip install` funcionam. |
| SSH | Não há | Tudo é feito pelo console no navegador. |
| HTTPS | Automático em `*.pythonanywhere.com`, com a opção **Force HTTPS** | Ver [HTTPS](#https). |

## Primeira vez

Os comandos desta página rodam no console **Bash** do PythonAnywhere (aba **Consoles**), no navegador, não no seu computador. Em todos os passos, troque `usuario` pelo seu nome de usuário no PythonAnywhere, inclusive no arquivo WSGI.

### Sua vez: preparar a conta e o código

1. Crie uma conta **Beginner** (gratuita) em pythonanywhere.com. O nome de usuário vira o endereço do site.
2. Em **Account → System image**, confira que a imagem é a `innit` (a que tem Python 3.12).
3. No GitHub, rode o workflow **Frontend** na `main` uma vez (**Actions → Frontend → Run workflow**). Ele cria a branch `frontend-dist`. Depois disso, cada merge na `main` que muda o frontend atualiza a branch sozinho.
4. No PythonAnywhere, abra um console **Bash** e rode:

```bash
git clone https://github.com/pablosscosta/listaqui.git ~/listaqui
```

```bash
python3.12 -m venv ~/listaqui/backend/.venv
```

```bash
cp ~/listaqui/backend/.env.example ~/listaqui/backend/.env && chmod 600 ~/listaqui/backend/.env
```

```bash
python3.12 -c "import secrets; print(secrets.token_urlsafe(50))"
```

5. Abra `~/listaqui/backend/.env` no editor da aba **Files** e deixe assim, trocando `usuario` pelo seu usuário e colando a chave gerada acima:

```dotenv
DJANGO_SECRET_KEY=<chave gerada>
DJANGO_DEBUG=false
DJANGO_ALLOWED_HOSTS=usuario.pythonanywhere.com
DJANGO_CSRF_TRUSTED_ORIGINS=https://usuario.pythonanywhere.com
DJANGO_NUM_PROXIES=1
DJANGO_SECURE_SSL_REDIRECT=false
DJANGO_SECURE_HSTS_SECONDS=31536000
DATABASE_URL=
FRONTEND_DIST_DIR=
```

O que cada variável faz está em [`backend/.env.example`](../backend/.env.example). Os motivos de `DJANGO_NUM_PROXIES=1` e `DJANGO_SECURE_SSL_REDIRECT=false` estão abaixo.

### Sua vez: configurar o app web

Na aba **Web**:

1. **Add a new web app** → **Manual configuration** (não a opção "Django") → **Python 3.12**.
2. **Code → Source code:** `/home/usuario/listaqui/backend`.
3. **Virtualenv:** `/home/usuario/listaqui/backend/.venv`.
4. **Code → WSGI configuration file:** abra o arquivo (`/var/www/usuario_pythonanywhere_com_wsgi.py`), apague o conteúdo de exemplo e deixe só:

```python
import sys

sys.path.insert(0, "/home/usuario/listaqui/backend")

from config.wsgi import application  # noqa: E402,F401
```

   As variáveis de ambiente vêm do `backend/.env`, que o `config/settings.py` lê ao iniciar.
5. **Security → Force HTTPS:** ligado.
6. **Static files:** deixe vazio. O WhiteNoise serve `/static/` de dentro do Django, com os mesmos cabeçalhos do ambiente local.

### Sua vez: primeiro deploy

No console Bash:

```bash
bash ~/listaqui/deploy/deploy.sh
```

Para ter acesso ao `/admin/`, crie um superusuário:

```bash
cd ~/listaqui/backend && .venv/bin/python manage.py createsuperuser
```

Depois confira o [checklist após o deploy](#checklist-após-o-deploy).

## Atualizações

Depois do merge na `main`, se o merge mudou o frontend, espere o workflow **Frontend** terminar no GitHub. Então, no console Bash do PythonAnywhere:

```bash
bash ~/listaqui/deploy/deploy.sh
```

O script ([`deploy/deploy.sh`](../deploy/deploy.sh)), em ordem:

1. Confere o virtualenv, o `backend/.env`, o arquivo WSGI e se não há mudanças locais no repositório.
2. Busca a `main` e a `frontend-dist` e confere se o build publicado é do frontend que está na `main` (compara o hash da árvore `frontend/`). Se não for, para **antes de mudar qualquer arquivo**, com a mensagem "Espere o workflow Frontend terminar".
3. Avança o código para a `main` (`git merge --ff-only`).
4. Troca o `frontend/dist` pelo build da `frontend-dist`.
5. Instala as dependências de produção (`requirements.txt`, sem as de desenvolvimento).
6. Copia o banco para `backend/backups/deploy-<data>.sqlite3` (`manage.py backup_db --kind deploy`) e mantém as 3 cópias de deploy mais recentes.
7. Roda `migrate`, `collectstatic` e `check --deploy`.
8. Recarrega o app tocando no arquivo WSGI (o mesmo efeito do botão **Reload**).
9. Confere `https://usuario.pythonanywhere.com/api/health/` e se o endereço com `http://` redireciona para `https://`.

O `check --deploy` tem três avisos que não se aplicam aqui, silenciados em `SILENCED_SYSTEM_CHECKS` (`backend/config/settings.py`) para que qualquer outro aviso apareça:
- **W008** (`SECURE_SSL_REDIRECT`): o redirecionamento é feito pelo **Force HTTPS**, e o passo 9 confere isso a cada deploy.
- **W005** (`SECURE_HSTS_INCLUDE_SUBDOMAINS`): `usuario.pythonanywhere.com` não tem subdomínios.
- **W021** (`SECURE_HSTS_PRELOAD`): a lista de preload é para domínios próprios, e o domínio é do PythonAnywhere.

## Decisões de configuração

### `DJANGO_NUM_PROXIES=1`

O limite de 10 tentativas de login por minuto conta por IP. O DRF decide o IP assim: com `NUM_PROXIES=0`, usa o `REMOTE_ADDR`; com `NUM_PROXIES=N`, usa o N-ésimo endereço a partir do fim do cabeçalho `X-Forwarded-For`.

O que a documentação do PythonAnywhere (*Web app client IP addresses*) diz:
- o `REMOTE_ADDR` é o endereço interno do balanceador de carga, igual para todo mundo;
- o `X-Forwarded-For` lista os endereços do cliente até o último, e o único que o PythonAnywhere garante é **o último**: o endereço de quem conectou no balanceador.

Logo, há um proxy (o balanceador), e o IP confiável é o último item do `X-Forwarded-For`, que é o que `NUM_PROXIES=1` usa. Os outros valores falham:
- **0:** todo mundo teria o IP do balanceador, e 10 senhas erradas de qualquer pessoa bloqueariam o login de todas.
- **2 ou mais:** o IP viria de um item que o próprio cliente pode escrever; mudando o cabeçalho a cada tentativa, ninguém seria bloqueado.

O teste `test_behind_one_proxy_the_limit_follows_the_ip_added_by_the_proxy` reproduz esse cabeçalho e falha com `NUM_PROXIES=0`. A conferência em produção está no checklist abaixo.

### HTTPS

O endereço `*.pythonanywhere.com` já tem certificado. O **Force HTTPS** redireciona `http://` para `https://` no balanceador, antes do Django. Por isso:
- `DJANGO_SECURE_SSL_REDIRECT=false`: o Django não precisa redirecionar de novo. Se o balanceador não repassasse o `X-Forwarded-Proto`, o redirecionamento do Django entraria em loop; com ele desligado, o app funciona nos dois casos.
- Os cookies de sessão e CSRF continuam só para HTTPS (`SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`), e o login confere a origem pelo `DJANGO_CSRF_TRUSTED_ORIGINS`.
- `DJANGO_SECURE_HSTS_SECONDS=31536000`: o navegador passa a recusar `http://` por um ano, o que protege o login em Wi-Fi público. Não tem risco de travar o acesso, porque o domínio sempre tem HTTPS.

### Service worker na raiz

O service worker só controla as páginas abaixo do caminho de onde foi servido, e o navegador só o aceita em HTTPS ([ADR 0007](adr/0007-pwa-com-leitura-offline.md)). O Django serve `/sw.js` e `/manifest.webmanifest` na raiz (`core/views.py`), com `Cache-Control: no-cache` para o navegador buscar versões novas. Na simulação local do deploy (HTTPS na frente, como no PythonAnywhere), `/sw.js` respondeu `200` com `text/javascript`, e os 13 arquivos da lista de precache responderam `200`.

## Checklist após o deploy

Sua vez, no celular e no computador:

1. Abra `https://usuario.pythonanywhere.com`, crie uma conta, crie a casa e adicione um item.
2. No Chrome do computador, em **DevTools → Application → Service workers**, o `sw.js` aparece ativo com escopo `https://usuario.pythonanywhere.com/`.
3. No celular, instale o app (no Android, **Instalar app**; no iPhone, **Adicionar à Tela de Início**), abra a lista, ative o modo avião e abra de novo: a lista aparece com "Sem conexão: mostrando a última versão."
4. Confira o limite de tentativas com o IP certo. No terminal do **seu computador** (não no PythonAnywhere), rode o bloco abaixo. Ele faz 10 tentativas de login com senha errada ao mesmo tempo, cada uma com um `X-Forwarded-For` forjado diferente, e depois uma 11ª. As 10 saem juntas porque o limite conta por minuto: em sequência, numa conexão lenta, elas podem passar de um minuto e a contagem recomeça.

```bash
SITE=https://usuario.pythonanywhere.com; JAR=$(mktemp); curl -s -c "$JAR" -o /dev/null "$SITE/api/session/"; TOKEN=$(awk '$6 == "csrftoken" {print $7}' "$JAR"); attempt() { curl -s -o /dev/null -w '%{http_code} ' -b "$JAR" -X POST "$SITE/api/session/" -H "Content-Type: application/json" -H "X-CSRFToken: $TOKEN" -H "Referer: $SITE/" -H "Origin: $SITE" -H "X-Forwarded-For: 198.51.100.$1" -d '{"email": "ninguem@exemplo.com", "password": "senha-errada"}'; }; for i in $(seq 1 10); do attempt "$i" & done; wait; attempt 11; echo
```

   O esperado é `400` dez vezes, em qualquer ordem, e `429` na última: o cabeçalho forjado não zerou a contagem. Se aparecer algum `429` entre os dez, é de um teste anterior ainda dentro do minuto. Em seguida, em até 1 minuto, tente entrar com senha errada pelo celular **no 4G** (outra rede): deve aparecer o erro de senha, não "Muitas tentativas". Os dois resultados juntos confirmam que o limite segue o IP real de cada pessoa. Conferido em 17/12/2026, no primeiro deploy.

## Rotina

### Renovação

O app gratuito para 1 mês depois da última renovação. O PythonAnywhere manda um e-mail antes, e o workflow [`renovacao.yml`](../.github/workflows/renovacao.yml) abre a issue "Renovar o app no PythonAnywhere" nos dias 1 e 15 de cada mês, se não houver uma aberta. Dois lembretes por mês porque um só cairia no mesmo dia em que o app para.

Sua vez, a cada issue de lembrete:
1. Na aba **Web**, clique em **Run until 1 month from today**.
2. Feche a issue.

Se o app parar, nada é apagado: o mesmo botão o liga de novo. O GitHub desliga workflows agendados de repositórios públicos depois de 60 dias sem commits; se o lembrete parar de chegar, reative em **Actions → Lembrete de renovação → Enable workflow**.

### Backup

O banco é copiado com a API de backup do SQLite, que gera uma cópia consistente mesmo com o app gravando ([ADR 0016](adr/0016-backup-diario-feito-pelo-app.md)). As cópias ficam em `~/listaqui/backend/backups/`, cada tipo com a sua rotação:

| Tipo | Quando | Ficam |
|---|---|---|
| `daily-<data>.sqlite3` | Feita pelo app na primeira requisição depois de 24 h sem cópia diária | 7 |
| `deploy-<data>.sqlite3` | A cada deploy, antes do `migrate` | 3 |
| `manual-<data>.sqlite3` | Com `manage.py backup_db` e antes de cada restauração | 3 |

As cópias guardam e-mails e hashes de senha, então a pasta é criada só para a conta (`700`) e cada cópia também (`600`). Uma cópia interrompida não entra na rotação, e o arquivo parcial é apagado.

Com o app aberto em algum celular, a consulta a cada 10 s garante a cópia diária. Num dia sem nenhum acesso não sai cópia, mas o banco também não mudou. No total são até 13 cópias: com o banco abaixo de 30 MiB, elas ocupam menos de 400 MiB. Confira o tamanho de vez em quando:

```bash
du -sh ~/listaqui/backend/db.sqlite3 ~/listaqui/backend/backups
```

Para uma cópia fora do servidor, baixe a mais recente pela aba **Files**. Para uma cópia na hora:

```bash
cd ~/listaqui/backend && .venv/bin/python manage.py backup_db
```

Uma falha na cópia diária não chega a quem usa o app: aparece no log de erros como `O backup diário do banco falhou.`

### Restaurar um backup

O comando `restore_db` confere se o arquivo é uma cópia íntegra do banco do Listaqui, guarda o banco atual como cópia `manual` e então copia o backup sobre o banco com a mesma API de backup. Sua vez, no console Bash:

1. Na aba **Web**, clique em **Disable** para ninguém gravar durante a troca.
2. Veja as cópias e escolha uma:

```bash
ls -lt ~/listaqui/backend/backups/
```

3. Restaure, trocando o nome do arquivo:

```bash
cd ~/listaqui/backend && .venv/bin/python manage.py restore_db backups/daily-20261223-101500-123456.sqlite3
```

4. Aplique as migrações. Uma cópia de antes de um deploy pode ter o esquema antigo do banco, e o código atual precisa do novo:

```bash
cd ~/listaqui/backend && .venv/bin/python manage.py migrate --noinput
```

5. Na aba **Web**, clique em **Enable** e abra o app para conferir a lista.

Se a cópia estiver corrompida ou não for um banco do Listaqui, o comando para com a mensagem "A cópia ... está corrompida" ou "... não é um banco do Listaqui" e não muda o banco. Para desfazer uma restauração, rode o `restore_db` com a cópia `manual` que ele acabou de criar; a rotação nunca apaga o arquivo que acabou de ser restaurado. Os testes `test_restore_brings_back_the_data_of_the_copy`, `test_restore_refuses_a_corrupted_copy_and_keeps_the_database` e `test_restore_refuses_files_that_are_not_a_copy_of_the_app` cobrem esses casos.

### Logs

Na aba **Web**, em **Log files**, ou no console, em `/var/log/`:
- **Erros** (`usuario.pythonanywhere.com.error.log`): os erros 500 com o traceback e as mensagens do app, como o backup diário. Quem escreve esse arquivo é um handler de log que o PythonAnywhere põe na raiz do `logging` depois de o Django configurar o log, no formato `<data>: <mensagem>`. Por isso o `LOGGING` (`backend/config/settings.py`) não cria handler próprio e deixa tudo propagar até a raiz ([issue #36](https://github.com/pablosscosta/listaqui/issues/36)). Respostas 4xx não entram (o log de acessos já as tem).
- **Acessos** (`usuario.pythonanywhere.com.access.log`): uma linha por requisição, com IP, caminho e horário. É do PythonAnywhere e está descrito na [página de privacidade](#aviso-de-privacidade).
- **Servidor** (`usuario.pythonanywhere.com.server.log`): o que o processo escreve no stdout e no stderr, como o início e a parada dos processos. O app não escreve nele.

O log de erros não guarda e-mails nem códigos de convite: ao criar cada registro de log, o app troca e-mails por `[e-mail]` e o código do convite em `/invites/...` por `[convite]`, inclusive dentro do traceback (`configure_logging` em `backend/core/logging.py`). Como a troca acontece antes de qualquer handler formatar o registro, ela vale também para o handler do PythonAnywhere. O traceback mostra as linhas de código e a mensagem do erro, não os valores das variáveis. O caminho registrado não inclui a query string. Outro dado que um dia aparecer numa mensagem de erro (um nome, por exemplo) não é removido; por isso as mensagens de erro do código não citam dados de quem usa o app.

Para ver os últimos erros:

```bash
tail -40 /var/log/usuario.pythonanywhere.com.error.log
```

### Aviso de privacidade

A página `/privacidade/` (`frontend/privacidade/index.html`) descreve as cópias do banco, o log de acessos (IP, página e horário), o log de erros e o servidor nos EUA (conta em `pythonanywhere.com`, não em `eu.pythonanywhere.com`). Se algum deles mudar, atualize o texto e a data "Atualizado em".

### Sua vez: depois do deploy da issue #14

1. As cópias antigas do deploy (`db-*.sqlite3`) não entram na nova rotação. Confira que já há uma cópia `deploy-` e uma `daily-`:

```bash
ls -lt ~/listaqui/backend/backups/
```

   Então apague as antigas:

```bash
rm ~/listaqui/backend/backups/db-*.sqlite3
```

2. Abra o app e, em seguida, confira que apareceu uma cópia `daily-` de hoje com `ls -lt ~/listaqui/backend/backups/`.
3. Teste a restauração com a cópia `daily-` de hoje, seguindo [Restaurar um backup](#restaurar-um-backup).
4. Rode `ls -lh /var/log/ | grep pythonanywhere` e anote quantos arquivos de cada log existem (por exemplo `error.log.1`, `.2.gz`). Isso mostra por quanto tempo o PythonAnywhere guarda os logs, o que a documentação não diz.
5. No GitHub, em **Actions → Lembrete de renovação → Run workflow**, rode o lembrete uma vez e confira que a issue foi aberta.

## Se algo der errado

A causa de um erro 500 aparece no log de erros do app (`tail -40 /var/log/usuario.pythonanywhere.com.error.log` no console, ou **Web → Log files**). O script mostra esse comando quando o site não responde.

| Sintoma | Causa provável |
|---|---|
| "a branch frontend-dist ainda não tem o build do frontend da main" | O workflow Frontend ainda está rodando ou falhou. Veja a aba **Actions**. |
| "há mudanças locais no repositório" | Algum arquivo versionado foi editado no servidor. `git -C ~/listaqui status` mostra qual. |
| A página mostra "Frontend não compilado" | O `frontend/dist` não existe; rode o deploy de novo. |
| Erro 500 em todas as páginas e `No module named 'config'` no log de erros | O caminho no `sys.path.insert` do arquivo WSGI não é `/home/usuario/listaqui/backend` (por exemplo, ficou `usuario` no lugar do seu nome). |
| `400 Bad Request` em todas as páginas | `DJANGO_ALLOWED_HOSTS` não tem `usuario.pythonanywhere.com`. |
| Login responde 403 (CSRF) | `DJANGO_CSRF_TRUSTED_ORIGINS` sem o `https://` ou com outro endereço. |
| "não redireciona para HTTPS" no fim do deploy | **Force HTTPS** desligado na aba **Web**. |
