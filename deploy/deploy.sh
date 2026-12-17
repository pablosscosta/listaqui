#!/usr/bin/env bash
# Deploy do Listaqui no PythonAnywhere (docs/deploy.md). Rode no console Bash do PythonAnywhere:
#   bash ~/listaqui/deploy/deploy.sh
#
# Atualiza o código pela main, publica o frontend compilado pelo CI (branch frontend-dist),
# instala as dependências, faz backup do SQLite, migra, coleta os estáticos e recarrega o app.
#
# Variáveis opcionais:
#   LISTAQUI_WSGI_FILE  arquivo WSGI do app (padrão: /var/www/<usuario>_pythonanywhere_com_wsgi.py)
#   LISTAQUI_SITE_URL   endereço do site para a conferência final (padrão: https://<usuario>.pythonanywhere.com)
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$REPO_DIR/backend"
VENV_DIR="$BACKEND_DIR/.venv"
DIST_DIR="$REPO_DIR/frontend/dist"
DIST_BRANCH="frontend-dist"
BACKUPS_KEPT=5
WSGI_FILE="${LISTAQUI_WSGI_FILE:-/var/www/${USER}_pythonanywhere_com_wsgi.py}"
SITE_URL="${LISTAQUI_SITE_URL:-https://${USER}.pythonanywhere.com}"

step() { printf '\n==> %s\n' "$*"; }
fail() { printf '\nErro: %s\n' "$*" >&2; exit 1; }

check_prerequisites() {
  [[ -x "$VENV_DIR/bin/python" ]] || fail "virtualenv não encontrado em $VENV_DIR (veja docs/deploy.md)."
  [[ -f "$BACKEND_DIR/.env" ]] || fail "backend/.env não existe; copie de backend/.env.example."
  [[ -f "$WSGI_FILE" ]] || fail "arquivo WSGI não encontrado: $WSGI_FILE (defina LISTAQUI_WSGI_FILE)."
  git -C "$REPO_DIR" diff --quiet HEAD || fail "há mudanças locais no repositório; o deploy só aplica o que está na main."
}

# The CI builds frontend/ and commits the result to the frontend-dist branch with the tree hash of
# frontend/ in the message. Same hash = a build made from exactly the code being deployed. The
# check runs before the code changes, so a missing build leaves the site as it was.
update_code() {
  step "Atualizando o código pela main"
  git -C "$REPO_DIR" fetch origin \
    "+refs/heads/main:refs/remotes/origin/main" \
    "+refs/heads/$DIST_BRANCH:refs/remotes/origin/$DIST_BRANCH"
  local expected built
  expected="$(git -C "$REPO_DIR" rev-parse origin/main:frontend)"
  built="$(git -C "$REPO_DIR" log -1 --format=%s "origin/$DIST_BRANCH" | awk '{print $NF}')"
  [[ "$built" == "$expected" ]] || fail "a branch $DIST_BRANCH ainda não tem o build do frontend da main.
Espere o workflow Frontend terminar no GitHub e rode o deploy de novo."
  git -C "$REPO_DIR" checkout --quiet main
  git -C "$REPO_DIR" merge --ff-only origin/main
  git -C "$REPO_DIR" log -1 --format='Commit: %h %s'
}

publish_frontend() {
  step "Publicando o frontend compilado pelo CI"
  local new_dist
  new_dist="$(mktemp -d "$REPO_DIR/frontend/.dist-XXXXXX")"
  git -C "$REPO_DIR" archive "origin/$DIST_BRANCH" | tar -x -C "$new_dist"
  rm -rf "$DIST_DIR"
  mv "$new_dist" "$DIST_DIR"
  chmod 755 "$DIST_DIR"
}

install_dependencies() {
  step "Instalando as dependências de produção"
  "$VENV_DIR/bin/pip" install --quiet --no-cache-dir -r "$BACKEND_DIR/requirements.txt"
}

# SQLite's online backup API: a consistent copy even if the app is writing at the same time.
backup_database() {
  step "Fazendo backup do banco"
  local db="$BACKEND_DIR/db.sqlite3" backups="$BACKEND_DIR/backups"
  if [[ ! -f "$db" ]]; then
    echo "Ainda não há banco em $db; nada a copiar."
    return
  fi
  mkdir -p "$backups"
  local target
  target="$backups/db-$(date +%Y%m%d-%H%M%S).sqlite3"
  "$VENV_DIR/bin/python" -c '
import sqlite3, sys
source, target = sqlite3.connect(sys.argv[1]), sqlite3.connect(sys.argv[2])
with target:
    source.backup(target)
source.close()
target.close()
' "$db" "$target"
  echo "Backup: $target"
  ls -1t "$backups"/db-*.sqlite3 | tail -n +$((BACKUPS_KEPT + 1)) | xargs -r rm --
}

run_django_commands() {
  step "Migrando o banco e coletando os estáticos"
  cd "$BACKEND_DIR"
  "$VENV_DIR/bin/python" manage.py migrate --noinput
  "$VENV_DIR/bin/python" manage.py collectstatic --noinput --clear --verbosity 0
  "$VENV_DIR/bin/python" manage.py check --deploy
}

reload_app() {
  step "Recarregando o app"
  # Touching the WSGI file reloads the web app (help.pythonanywhere.com/pages/ReloadWebApp).
  touch "$WSGI_FILE"
}

check_site() {
  step "Conferindo $SITE_URL"
  # While the workers restart, PythonAnywhere may answer with redirects; retry for a while.
  curl --fail --silent --show-error --location --max-redirs 5 \
    --retry 6 --retry-delay 5 --retry-all-errors "$SITE_URL/api/health/" ||
    fail "o site não respondeu ao /api/health/. A causa aparece no log de erros do app:
  tail -40 /var/log/${SITE_URL#https://}.error.log"
  echo
  # Django does not redirect to HTTPS here (DJANGO_SECURE_SSL_REDIRECT=false): the "Force HTTPS"
  # option of the web app does it before Django. Confirm it is still on.
  local http_url="http://${SITE_URL#https://}/api/health/" location
  location="$(curl --silent --output /dev/null --write-out '%{redirect_url}' "$http_url" || true)"
  [[ "$location" == https://* ]] || fail "$http_url não redireciona para HTTPS.
Ligue \"Force HTTPS\" na aba Web do PythonAnywhere e recarregue o app."
  printf 'HTTP redireciona para HTTPS.\nDeploy concluído.\n'
}

# Everything runs inside main: git may rewrite this file during update_code, and bash reads a
# script as it goes, but a function body is read whole before it runs.
main() {
  check_prerequisites
  update_code
  publish_frontend
  install_dependencies
  backup_database
  run_django_commands
  reload_app
  check_site
}

main "$@"
