# Checklist executável — normalizar Postgres/Redis local

> Contexto validado nesta máquina:
> - API compila e builda com sucesso.
> - `apps/api/compile_errors.txt` está limpo.
> - Bloqueio atual de runtime: Postgres (credencial inválida) + Redis indisponível.
> - `docker` não está disponível neste ambiente no momento.

## 1) Pré-checagem rápida

No diretório raiz do projeto:

```powershell
cd "c:\Users\elize\OneDrive\Desktop\Projeto PDF"
npm run build --workspace=api
```

Esperado: build finaliza sem erros.

## 2) Validar .env da API

Arquivo: `apps/api/.env`

Campos mínimos:

```env
DATABASE_URL=postgresql://fileflow:fileflow123@localhost:5432/fileflow
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
JWT_SECRET=...
ENCRYPTION_KEY=... (64 chars hex)
```

## 3) Subir/normalizar Postgres e Redis

## Opção A (recomendada): Docker Compose

> Requer Docker Desktop instalado e rodando.

```powershell
cd "c:\Users\elize\OneDrive\Desktop\Projeto PDF"
docker compose up -d postgres redis
docker compose ps
```

Se o Postgres já existia com senha diferente e continua falhando autenticação:

```powershell
docker compose down
docker volume rm projeto-pdf_postgres_data
docker compose up -d postgres redis
```

> Isso recria o banco com as credenciais do `docker-compose.yml` (`fileflow/fileflow123`).

## Opção B: serviços locais (sem Docker)

Garanta manualmente:
- Postgres escutando em `localhost:5432`
- banco `fileflow` existente
- usuário `fileflow` com senha `fileflow123`
- Redis escutando em `localhost:6379`

## 4) Testes de conexão (infra)

### 4.1 Teste de portas

```powershell
Test-NetConnection localhost -Port 5432
Test-NetConnection localhost -Port 6379
```

`TcpTestSucceeded` deve ser `True` em ambos.

### 4.2 Teste de Postgres (autenticação real)

```powershell
cd "c:\Users\elize\OneDrive\Desktop\Projeto PDF"
node -e "const {Client}=require('pg');(async()=>{const c=new Client({connectionString:'postgresql://fileflow:fileflow123@localhost:5432/fileflow'});try{await c.connect();console.log('PG_AUTH_OK')}catch(e){console.error('PG_AUTH_FAIL',e.message);process.exit(1)}finally{await c.end().catch(()=>{})}})();"
```

Esperado: `PG_AUTH_OK`.

### 4.3 Teste de Redis

```powershell
cd "c:\Users\elize\OneDrive\Desktop\Projeto PDF"
node -e "const Redis=require('ioredis');const r=new Redis({host:'localhost',port:6379,lazyConnect:true});(async()=>{try{await r.connect();const pong=await r.ping();console.log('REDIS_OK',pong)}catch(e){console.error('REDIS_FAIL',e.message);process.exit(1)}finally{r.disconnect()}})();"
```

Esperado: `REDIS_OK PONG`.

## 5) Smoke test da API

### 5.1 Subir API

```powershell
cd "c:\Users\elize\OneDrive\Desktop\Projeto PDF\apps\api"
npm run dev
```

### 5.2 Em outro terminal, validar docs/boot

```powershell
curl.exe -I http://localhost:3001/api/docs
```

Esperado: status `200` ou `301/302`.

### 5.3 Verificar ausência dos erros antigos

Não deve aparecer no log:
- `password authentication failed for user "fileflow"`
- `ECONNREFUSED` para Redis
- `Unable to connect to the database. Retrying...`

## 6) Se ainda falhar

1. Confirme `DATABASE_URL` ativo (sem conflito com outro `.env` no monorepo).
2. Confirme que nenhuma instância antiga de Postgres usa credenciais diferentes.
3. Se estiver sem Docker, valide usuário/senha no Postgres local:
   - usuário: `fileflow`
   - senha: `fileflow123`
   - banco: `fileflow`
