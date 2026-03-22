# X1WORLD 🎮

**Zero-Cost & High-Security Multiplayer Game Backend**

Backend construído com FastAPI implementando o protocolo de boas práticas para jogos multiplayer: JWT rotation, WebSocket para jogos em turnos, WebRTC signaling P2P, matchmaking, anti-replay e resiliência contra cold starts.

---

## 🏗️ Arquitetura

```
x1world/
├── backend/
│   ├── main.py              # App entry point, CORS, middleware
│   ├── config.py            # Settings via pydantic-settings
│   ├── auth/
│   │   ├── schemas.py       # Pydantic models (Anti-Injection)
│   │   ├── security.py      # JWT criação/validação + bcrypt
│   │   ├── dependencies.py  # Bearer dependency para rotas protegidas
│   │   └── router.py        # /auth/register|login|refresh|logout
│   ├── security/
│   │   ├── nonce.py         # Anti-Replay: nonce store com TTL
│   │   └── rate_limiter.py  # Sliding window por IP
│   ├── ws/
│   │   ├── manager.py       # ConnectionManager (JWT no handshake)
│   │   └── router.py        # WS /ws/game/{room_id}
│   ├── signaling/
│   │   └── router.py        # WS /signal/{room_id} (WebRTC relay)
│   ├── matchmaking/
│   │   └── router.py        # /matchmaking/queue|status
│   └── database/
│       ├── client.py        # Supabase singleton (PgBouncer :6543)
│       └── schema.py        # SQL das tabelas (users, matches, refresh_tokens)
├── Dockerfile
├── render.yaml
└── .github/workflows/deploy.yml
```

---

## 🚀 Setup Local

### 1. Pré-requisitos
- Python 3.12+
- Conta no [Supabase](https://supabase.com)

### 2. Instalar dependências
```bash
cd backend
pip install -r requirements.txt
```

### 3. Configurar variáveis de ambiente
```bash
cp .env.example .env
# Edite .env com suas credenciais reais
```

> ⚠️ Use a porta **6543** na `DATABASE_URL` (PgBouncer / Transaction Mode) para não esgotar o pool do Supabase free tier.

### 4. Criar tabelas no Supabase
Abra o **SQL Editor** no painel do Supabase e cole o conteúdo de `backend/database/schema.py` (variável `SCHEMA_SQL`).

### 5. Rodar o servidor
```bash
cd ..  # volta para /x1world
uvicorn backend.main:app --reload --port 8000
```

Acesse a documentação em: **http://localhost:8000/docs**

---

## 🔐 Segurança Implementada

| Camada | Implementação |
|--------|---------------|
| **Autenticação** | JWT Access (15 min) + Refresh Token rotacionado em cookie `HttpOnly; Secure; SameSite=Lax` |
| **Anti-Injection** | Pydantic valida strictamente cada payload recebido no WebSocket |
| **Anti-Replay** | Nonce store com TTL de 60s — bloqueia o reenvio do mesmo pacote |
| **Rate Limiting** | Sliding window: max 60 req/min por IP (customizável via `.env`) |
| **WebRTC Desync** | Se ambos os peers reportarem `desync`, o servidor invalida a partida no banco |
| **JWT no Handshake** | O WebSocket valida o token UMA vez no handshake, não por mensagem |

---

## 🌐 Endpoints

### Auth
| Método | Rota | Descrição |
|--------|------|-----------|
| `POST` | `/auth/register` | Cadastrar novo jogador |
| `POST` | `/auth/login` | Login — seta cookie refresh |
| `POST` | `/auth/refresh` | Renovar access token (JWT Rotation) |
| `POST` | `/auth/logout` | Limpar cookie refresh |

### Matchmaking (requer Bearer token)
| Método | Rota | Descrição |
|--------|------|-----------|
| `POST` | `/matchmaking/queue` | Entrar na fila |
| `GET`  | `/matchmaking/status` | Verificar pareamento |
| `DELETE` | `/matchmaking/queue` | Sair da fila |

### WebSocket — Jogo em Turnos
```
WS /ws/game/{room_id}?token=<access_token>
```

**Payload exemplo (enviado pelo cliente):**
```json
{
  "action_type": "move",
  "nonce": "a1b2c3d4-uuid",
  "timestamp": 1711119600000,
  "position_x": 5,
  "position_y": 3
}
```

### WebRTC Signaling
```
WS /signal/{room_id}?token=<access_token>
```
Relay puro para `offer`, `answer`, `ice-candidate`. Detecta `desync` e invalida partidas.

### Infraestrutura
| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/health` | Health check (anti-cold-start) |

---

## 🛡️ Anti-Cold-Start (Render.com Free Tier)

Configure o [cron-job.org](https://cron-job.org) para enviar um `GET` para:

```
https://<sua-app>.onrender.com/health
```

**Intervalo:** a cada **10 minutos**

Isso mantém o servidor ativo artificialmente, evitando o cold start de ~40 segundos.

---

## 📦 Deploy no Render.com

1. Faça fork/clone deste repositório
2. Acesse [render.com](https://render.com) e crie um novo **Web Service**
3. Conecte ao repositório GitHub
4. O `render.yaml` já configura automaticamente:
   - Build: `pip install -r backend/requirements.txt`
   - Start: `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`
   - Health check: `/health`
5. Configure as variáveis de ambiente secretas no painel do Render:
   - `SECRET_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `ALLOWED_ORIGINS`

### CI/CD (GitHub Actions)
- `push` na branch `main` → lint automático com `ruff` + deploy via **Render Deploy Hook**
- Adicione o segredo `RENDER_DEPLOY_HOOK_URL` nas configurações do GitHub repo (`Settings > Secrets`)

---

## 🗄️ Stack Tecnológica

| Camada | Tecnologia |
|--------|------------|
| Framework | FastAPI 0.111 |
| Server | Uvicorn (ASGI) |
| Auth | python-jose (JWT) + passlib (bcrypt) |
| Validation | Pydantic v2 |
| Database | Supabase (PostgreSQL + PgBouncer :6543) |
| Deploy | Render.com |
| CI/CD | GitHub Actions |
| Anti-sleep | cron-job.org |

---

## 📜 Licença

MIT — Feito com ❤️ para o projeto X1WORLD.
