# Deploy no PythonAnywhere

O Listaqui roda num app web gratuito do PythonAnywhere ([ADR 0010](adr/0010-hospedagem-pythonanywhere.md)): o Django serve a API e o frontend compilado no mesmo endereço, `https://<usuario>.pythonanywhere.com`. O frontend é compilado no GitHub Actions e chega ao servidor pela branch `frontend-dist` ([ADR 0013](adr/0013-build-do-frontend-no-ci.md)). Cada atualização é um comando no console: `bash ~/listaqui/deploy/deploy.sh`.

## O que o plano gratuito oferece

Conferido na documentação do PythonAnywhere em 17/12/2026 (páginas de preços, *Free accounts features*, *Python versions*, *Node*, *Web app client IP addresses*, *HTTPS setup*, *Reload web app* e o post do blog de 15/12/2025 sobre as mudanças no plano gratuito).

| Item | Plano gratuito | Efeito no Listaqui |
|---|---|---|
| App web | 1, com 1 processo, em `<usuario>.pythonanywhere.com` | Sem domínio próprio. Um processo basta para uma casa. |
| Validade | O app para depois de 1 mês sem renovação | O PythonAnywhere avisa por e-mail; renove na aba **Web**. Nada é apagado. |
| Disco | 512 MiB | Código, virtualenv, banco e backups cabem; Node e `node_modules` não caberiam junto. |
| CPU | 100 s por dia nos consoles | O deploy gasta poucos segundos; compilar o frontend aqui gastaria a cota. |
| Python | 3.12 e 3.13 na imagem de sistema `innit` | O projeto usa 3.12. |
| Node | Não vem instalado; só via nvm | O build fica no CI. |
| Banco | Sem MySQL e sem PostgreSQL para contas novas | SQLite em disco ([ADR 0009](adr/0009-banco-sqlite.md)). |
| Tarefas agendadas | Não há para contas novas | O backup roda a cada deploy, não por agendamento. |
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
6. Copia o banco para `backend/backups/` e mantém as 5 cópias mais recentes.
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

- **Renovação mensal:** quando chegar o e-mail do PythonAnywhere, clique em **Run until 1 month from today** na aba **Web**.
- **Backup:** cada deploy guarda uma cópia do banco em `~/listaqui/backend/backups/`. Para ter uma cópia fora do servidor, baixe o arquivo mais recente pela aba **Files**. Para fazer uma cópia sem deploy, rode o script de novo: sem mudanças na `main`, ele só refaz o backup, as checagens e o reload.
- **Restaurar um backup:** pare o app (**Disable** na aba **Web**), copie o arquivo escolhido sobre `backend/db.sqlite3`, ligue o app de novo.
- **Logs:** na aba **Web**, em **Log files** (erros e acessos).
- **Aviso de privacidade:** a página `/privacidade/` (`frontend/privacidade/index.html`) descreve os backups, o log de acessos (IP, página e horário) e o servidor nos EUA (conta em `pythonanywhere.com`, não em `eu.pythonanywhere.com`). Se algum deles mudar, atualize o texto.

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
