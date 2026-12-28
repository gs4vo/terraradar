#!/usr/bin/env bash

set -Eeuo pipefail
umask 077

readonly ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly COMPOSE_FILE="$ROOT_DIR/docker-compose.prod.yml"
readonly ENV_FILE="$ROOT_DIR/.env.vps"
readonly ENV_EXAMPLE="$ROOT_DIR/.env.vps.example"
readonly PROJECT_NAME="terra-radar"

if [[ -t 1 ]]; then
  readonly GREEN='\033[0;32m'
  readonly YELLOW='\033[0;33m'
  readonly RED='\033[0;31m'
  readonly RESET='\033[0m'
else
  readonly GREEN=''
  readonly YELLOW=''
  readonly RED=''
  readonly RESET=''
fi

info() {
  printf '%b\n' "${GREEN}→${RESET} $*"
}

warn() {
  printf '%b\n' "${YELLOW}Aviso:${RESET} $*" >&2
}

die() {
  printf '%b\n' "${RED}Erro:${RESET} $*" >&2
  exit 1
}

usage() {
  cat <<'EOF'
Uso: ./deploy-vps.sh <comando> [opções]

Comandos:
  init [domínio] [e-mail]  Cria .env.vps com o domínio e o e-mail
  deploy                   Valida, constrói e inicia o Terra Radar
  update                   Executa git pull --ff-only e faz novo deploy
  status                   Mostra o estado dos containers
  logs [serviço]           Acompanha os logs (web, backend ou redis)
  restart [serviço]        Reinicia todo o stack ou apenas um serviço
  stop                     Para os containers sem apagar os dados
  doctor                   Verifica Docker, configuração, DNS e portas
  help                     Mostra esta ajuda

Primeiro uso:
  ./deploy-vps.sh init terraradar.com.br seu-email@exemplo.com
  nano .env.vps
  ./deploy-vps.sh deploy
EOF
}

require_command() {
  command -v "$1" >/dev/null 2>&1 || die "Comando '$1' não encontrado. $2"
}

require_docker() {
  require_command docker "Instale o Docker Engine antes de continuar: https://docs.docker.com/engine/install/"
  docker info >/dev/null 2>&1 || die "O Docker não está ativo ou seu usuário não possui acesso ao daemon."
  docker compose version >/dev/null 2>&1 || die "O plugin 'docker compose' não está instalado."
}

compose() {
  docker compose \
    --project-name "$PROJECT_NAME" \
    --project-directory "$ROOT_DIR" \
    --env-file "$ENV_FILE" \
    --file "$COMPOSE_FILE" \
    "$@"
}

env_value() {
  local key="$1"
  awk -v key="$key" '
    index($0, key "=") == 1 {
      sub("^[^=]*=", "")
      print
      exit
    }
  ' "$ENV_FILE"
}

set_env_value() {
  local key="$1"
  local value="$2"
  local temporary
  temporary="$(mktemp)"
  awk -v key="$key" -v value="$value" '
    index($0, key "=") == 1 {
      print key "=" value
      found = 1
      next
    }
    { print }
    END {
      if (!found) print key "=" value
    }
  ' "$ENV_FILE" > "$temporary"
  mv "$temporary" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
}

validate_domain() {
  [[ "$1" =~ ^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$ ]] ||
    die "Domínio inválido: '$1'. Informe apenas o domínio, sem https:// ou barras."
  [[ "$1" == *.* ]] || die "O domínio precisa conter uma extensão, por exemplo terraradar.com.br."
}

validate_email() {
  [[ "$1" =~ ^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$ ]] ||
    die "E-mail inválido: '$1'."
}

ensure_env() {
  [[ -f "$ENV_FILE" ]] || die "Arquivo .env.vps não encontrado. Execute './deploy-vps.sh init' primeiro."
  chmod 600 "$ENV_FILE"

  local domain user_agent
  domain="$(env_value TERRA_RADAR_DOMAIN)"
  user_agent="$(env_value NOMINATIM_USER_AGENT)"

  validate_domain "$domain"
  [[ "$domain" != "terraradar.exemplo.com" ]] || die "Substitua o domínio de exemplo em .env.vps."
  [[ -n "$user_agent" && "$user_agent" == *"@"* ]] || die "NOMINATIM_USER_AGENT precisa incluir um e-mail de contato."
}

init_env() {
  local domain="${1:-}"
  local email="${2:-}"

  [[ -f "$ENV_FILE" ]] && die ".env.vps já existe. Para evitar sobrescrever segredos, edite-o manualmente."
  cp "$ENV_EXAMPLE" "$ENV_FILE"
  chmod 600 "$ENV_FILE"

  if [[ -n "$domain" ]]; then
    validate_domain "$domain"
    set_env_value TERRA_RADAR_DOMAIN "${domain,,}"
  fi

  if [[ -n "$email" ]]; then
    validate_email "$email"
    set_env_value NOMINATIM_USER_AGENT "TerraRadar/1.0-$email"
  fi

  info "Arquivo .env.vps criado."
  if [[ -z "$domain" || -z "$email" ]]; then
    warn "Edite .env.vps e informe TERRA_RADAR_DOMAIN e NOMINATIM_USER_AGENT antes do deploy."
  else
    info "Configuração inicial preenchida para $domain."
  fi
}

web_port() {
  local port
  port="$(env_value TERRA_RADAR_PORT)"
  printf '%s' "${port:-8083}"
}

# Roda antes de mexer nos containers: com a porta ocupada, o site atual continua no ar.
check_port() {
  local port owner
  port="$(web_port)"
  owner="$(docker ps --filter "publish=$port" --format '{{.Names}}' | head -n 1)"
  [[ "$owner" == "$PROJECT_NAME-web-1" ]] && return 0
  [[ -z "$owner" ]] || die "A porta $port já é usada pelo container '$owner'. Escolha outra em TERRA_RADAR_PORT (.env.vps) e no proxy_pass do Nginx."
  if command -v ss >/dev/null 2>&1 && ss -lntH | awk '{print $4}' | grep -Eq ":$port$"; then
    die "A porta $port já é usada por outro programa. Escolha outra em TERRA_RADAR_PORT (.env.vps) e no proxy_pass do Nginx."
  fi
}

deploy() {
  require_docker
  ensure_env
  check_port
  info "Validando a configuração do Docker Compose..."
  compose config --quiet
  info "Construindo as imagens de produção..."
  compose build --pull
  info "Iniciando o Terra Radar..."
  compose up --detach --remove-orphans
  wait_for_backend
  wait_for_web
  show_access_hint
}

update() {
  require_command git "Instale o Git ou envie os arquivos atualizados manualmente para a VPS."
  if git -C "$ROOT_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    info "Buscando atualizações do repositório..."
    git -C "$ROOT_DIR" pull --ff-only
  else
    warn "Esta pasta não é um repositório Git; o deploy usará os arquivos atuais."
  fi
  deploy
}

wait_for_web() {
  local attempt
  for attempt in $(seq 1 15); do
    if compose exec --no-TTY web wget -q -O /dev/null http://127.0.0.1/ >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done

  die "O site não respondeu dentro de 30 segundos. Consulte './deploy-vps.sh logs web'."
}

wait_for_backend() {
  local attempt
  for attempt in $(seq 1 30); do
    if compose exec --no-TTY backend wget -q -O - http://127.0.0.1:3000/api/health >/dev/null 2>&1; then
      info "Backend saudável."
      return 0
    fi
    sleep 2
  done

  warn "O backend não respondeu dentro de 60 segundos. Consulte './deploy-vps.sh logs backend'."
  return 1
}

show_access_hint() {
  local domain
  domain="$(env_value TERRA_RADAR_DOMAIN)"
  info "Deploy concluído. Acesse: https://$domain"
  info "O Nginx precisa repassar o domínio para http://127.0.0.1:$(web_port)."
}

doctor() {
  require_docker
  ensure_env
  info "Docker: $(docker --version)"
  info "Compose: $(docker compose version --short)"
  compose config --quiet
  info "docker-compose.prod.yml válido."

  local domain
  domain="$(env_value TERRA_RADAR_DOMAIN)"
  if command -v getent >/dev/null 2>&1 && getent ahosts "$domain" >/dev/null 2>&1; then
    info "DNS encontrado para $domain."
  else
    warn "O DNS de $domain ainda não aponta para um endereço acessível."
  fi

  check_port
  info "Porta $(web_port) disponível para o Terra Radar."
}

main() {
  local command="${1:-help}"
  case "$command" in
    init)
      init_env "${2:-}" "${3:-}"
      ;;
    deploy)
      deploy
      ;;
    update)
      update
      ;;
    status)
      require_docker
      ensure_env
      compose ps
      ;;
    logs)
      require_docker
      ensure_env
      if [[ -n "${2:-}" ]]; then
        compose logs --follow --tail 200 "$2"
      else
        compose logs --follow --tail 200
      fi
      ;;
    restart)
      require_docker
      ensure_env
      if [[ -n "${2:-}" ]]; then
        compose restart "$2"
      else
        compose restart
      fi
      ;;
    stop)
      require_docker
      ensure_env
      compose stop
      info "Containers parados. Os volumes e dados foram preservados."
      ;;
    doctor)
      doctor
      ;;
    help|-h|--help)
      usage
      ;;
    *)
      usage
      die "Comando desconhecido: $command"
      ;;
  esac
}

main "$@"
