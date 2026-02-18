# 🧪 GUIA DE TESTE - Frontend e Workers

**Data:** 15/02/2026  
**Objetivo:** Validar funcionalidades implementadas

---

## 🚀 Setup Inicial

```bash
# Terminal 1: Backend API
cd "Projeto PDF"
npm run dev:api

# Terminal 2: Frontend Web
npm run dev:web

# Terminal 3: Workers
npm run dev:workers

# Terminal 4: Monitor (opcional)
npm run docker:up
```

---

## 🧪 Testes Frontend

### 1. Login & Autenticação

```
URL: http://localhost:3000/login

Teste 1: Login válido
- Email: demo@fileflow.com
- Senha: Demo@123456
- ✅ Esperado: Redirecionar para /dashboard

Teste 2: Login inválido
- Email: invalido@example.com
- Senha: senhaerrada
- ✅ Esperado: Mostrar erro "Credenciais inválidas"

Teste 3: Logout
- Na página /dashboard/settings
- Clicar em "Sair da Conta"
- ✅ Esperado: Redirecionar para /login
```

### 2. Dashboard - Files Page

```
URL: http://localhost:3000/dashboard/files

Teste 1: Carregar arquivos
- Página deve carregar lista de arquivos
- ✅ Esperado: Tabela com colunas (Nome, Tamanho, Data, Status)

Teste 2: Buscar arquivo
- Digitar nome na busca
- ✅ Esperado: Filtrar arquivos em tempo real

Teste 3: Filtro por status
- Selecionar "Pronto"
- ✅ Esperado: Mostrar apenas arquivos READY

Teste 4: Paginação
- Se houver múltiplas páginas
- Clicar em "Next"
- ✅ Esperado: Navegar para próxima página

Teste 5: Download
- Clicar em ícone Download
- ✅ Esperado: Iniciar download do arquivo

Teste 6: Delete
- Clicar em ícone Trash
- Confirmar no popup
- ✅ Esperado: Arquivo removido da lista
```

### 3. Dashboard - Jobs Page

```
URL: http://localhost:3000/dashboard/jobs

Teste 1: Carregar jobs
- Página deve listar processamentos
- ✅ Esperado: Cards com status de cada job

Teste 2: Filtro por status
- Selecionar "Processando"
- ✅ Esperado: Mostrar jobs em PROCESSING

Teste 3: Filtro por tipo
- Selecionar "Compressar"
- ✅ Esperado: Mostrar jobs de COMPRESS

Teste 4: Auto-refresh
- Aguardar 5 segundos
- ✅ Esperado: Página atualizar automaticamente

Teste 5: Progresso visível
- Job em processamento deve mostrar barra
- ✅ Esperado: Barra preenchida (0-100%)

Teste 6: Erro display
- Job falhado deve mostrar mensagem
- ✅ Esperado: Erro em red box

Teste 7: Refresh manual
- Clicar botão "Atualizar"
- ✅ Esperado: Carregar dados do servidor
```

### 4. Dashboard - Settings Page

```
URL: http://localhost:3000/dashboard/settings

Teste 1: Aba Profile
- Alterar nome e email
- Clicar "Salvar Alterações"
- ✅ Esperado: Mensagem de sucesso + dados atualizados

Teste 2: Aba Security
- Alterar senha
  - Senha atual: Demo@123456
  - Nova senha: NovaAdmin@2026
  - Confirmar nova senha
- ✅ Esperado: Mensagem "Senha alterada com sucesso!"

Teste 3: Validação de senha
- Digitar senhas diferentes
- Clicar "Alterar Senha"
- ✅ Esperado: Erro "As senhas não coincidem"

Teste 4: Aba Notifications
- Marcar/desmarcar opções
- Clicar "Salvar Preferências"
- ✅ Esperado: Confirmação

Teste 5: Aba API
- Deve ter link para /api-hub
- ✅ Esperado: Link clicável
```

### 5. Dashboard - Team Page

```
URL: http://localhost:3000/dashboard/team

Teste 1: Carregar membros
- ✅ Esperado: Lista de membros do team

Teste 2: Convite de membro
- Digitar email
- Selecionar role
- Clicar "Convidar"
- ✅ Esperado: Membro adicionado

Teste 3: Remover membro
- Clicar botão remover
- ✅ Esperado: Membro removido da lista
```

### 6. Responsividade (Mobile)

```
F12 → Toggle Device Toolbar

Teste em 375px (mobile)
- Hamburger menu deve funcionar
- ✅ Esperado: Menu colapsável
- Tabelas responsivas
- ✅ Esperado: Horizontal scroll ou stack

Teste em 768px (tablet)
- Layout deve adaptar
- ✅ Esperado: 2 colunas em grid

Teste em 1024px (desktop)
- Layout completo
- ✅ Esperado: 3+ colunas
```

---

## ⚙️ Testes Workers

### 1. Worker Startup

```bash
npm run dev:workers

✅ Esperado nos logs:
[hh:mm:ss] [AppModule] Initialized worker service
[hh:mm:ss] [ScheduleService] Initialized scheduled tasks
```

### 2. Job Processing

```
Criar um job via API:
POST /api/jobs

{
  "type": "PDF_COMPRESS",
  "inputFileIds": ["file-id-1"],
  "options": { "level": "medium" }
}

✅ Esperado:
- Job criado com status PENDING
- Job logo entra em PROCESSING
- Logs: [PdfProcessor] [INFO] Compressing PDF...
- Job muda para COMPLETED
- outputFileId preenchido
```

### 3. Document Conversion

```
Testar conversão DOCX → PDF:

POST /api/jobs
{
  "type": "DOCX_TO_PDF",
  "inputFileIds": ["docx-file-id"],
  "options": {}
}

✅ Esperado nos logs:
[DocumentProcessor] [INFO] Starting DOCX to PDF conversion
[DocumentProcessor] [INFO] File uploaded to S3: converted.pdf
[DocumentProcessor] [INFO] Job completed successfully
```

### 4. Cleanup Tasks

```
Monitorar logs:
npm run dev:workers | grep Cleanup

✅ Esperado a cada hora:
[ScheduleService] Running hourly cleanup job...
[Cleanup] Starting temporary files cleanup...
[Cleanup] Found X expired files
[Cleanup] Cleanup completed. Deleted Y files

✅ Esperado diariamente (meia-noite):
[ScheduleService] Running daily failed jobs cleanup...
[Cleanup] Cleaned X old failed jobs
```

### 5. Health Report

```
Monitorar logs:
npm run dev:workers | grep "Worker Health Report"

✅ Esperado a cada 30 minutos:
[Schedule] Worker Health Report: {
  totalJobs: 125,
  completedJobs: 100,
  failedJobs: 5,
  processingJobs: 2,
  pendingJobs: 18,
  failureRate: 4.0,
  queueSize: 20,
  timestamp: "2026-02-15T14:30:00Z"
}
```

### 6. Stuck Jobs Detection

```
✅ Esperado a cada 10 minutos:
[Schedule] Checking for stuck jobs...
[Schedule] Found X potentially stuck jobs
[Schedule] Marked job abc123 as failed due to timeout
```

### 7. Retry Logic

```
Simular falha de job:
- Processar arquivo corrompido
- Job deve falhar
- Logs: [Retry] Job requeued after 2000ms (attempt 1/3)
- Job tenta novamente após 2 segundos
- Se falhar 3 vezes → permanente failure
```

### 8. Error Handling

```
Teste 1: Arquivo muito grande
POST /api/files
- Upload arquivo > 100MB
✅ Esperado: Erro 413 "File too large"

Teste 2: Arquivo vazio
- Tentar processar arquivo vazio
✅ Esperado: Job falha com "File is empty"

Teste 3: S3 indisponível
- Parar container MinIO
- Tentar processar arquivo
✅ Esperado: Job falha com error handling correto
```

---

## 📊 Testes de Integração

### Frontend → Backend → Workers

```
Teste completo de flow:

1. Fazer login (Frontend)
   - URL: http://localhost:3000/login
   - Credenciais: demo@fileflow.com / Demo@123456

2. Upload arquivo (Frontend)
   - URL: http://localhost:3000/dashboard/files
   - Arrastar PDF para upload zone
   - ✅ Esperado: Arquivo em PENDING

3. Criar job de processamento (Frontend)
   - URL: http://localhost:3000/dashboard/files
   - Clicar em ação de compressão
   - ✅ Esperado: Job criado, status PENDING

4. Monitorar progresso (Frontend)
   - URL: http://localhost:3000/dashboard/jobs
   - ✅ Esperado: Job em PROCESSING
   - Barra preenchida progressivamente

5. Job completa (Worker)
   - Monitor logs do worker
   - ✅ Esperado: Logs de conclusão

6. Ver resultado (Frontend)
   - Página jobs atualiza automaticamente
   - ✅ Esperado: Job em COMPLETED
   - Arquivo de saída listado
   - Permitir download
```

---

## 🔍 Testes de Database

### Verificar dados via SQL

```bash
# Conectar ao PostgreSQL
docker exec -it fileflow-postgres psql -U fileflow -d fileflow

# Listar usuários
SELECT id, email, name, role FROM users LIMIT 5;

# Listar jobs
SELECT id, type, status, progress_percent FROM jobs LIMIT 10;

# Listar arquivos
SELECT id, name, size, status FROM files LIMIT 10;

# Ver estatísticas
SELECT 
  COUNT(*) as total_jobs,
  SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) as completed,
  SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) as failed,
  SUM(CASE WHEN status = 'PROCESSING' THEN 1 ELSE 0 END) as processing
FROM jobs;
```

---

## 📈 Testes de Performance

### Load Test Simples

```bash
# Usando Apache Bench
ab -n 100 -c 10 http://localhost:3001/api/health

# Usando wrk
wrk -t4 -c100 -d30s http://localhost:3001/api/health

# Esperado:
# - Response time < 100ms
# - Success rate > 99%
# - CPU usage < 50%
```

---

## 🔒 Testes de Segurança

### Token Validation

```bash
# Sem token
curl http://localhost:3001/api/users/me
# ✅ Esperado: 401 Unauthorized

# Com token inválido
curl -H "Authorization: Bearer invalid" http://localhost:3001/api/users/me
# ✅ Esperado: 401 Unauthorized

# Com token válido
curl -H "Authorization: Bearer <valid-token>" http://localhost:3001/api/users/me
# ✅ Esperado: 200 OK com dados do usuário
```

### Rate Limiting

```bash
# Fazer múltiplas requisições rapidamente
for i in {1..101}; do
  curl http://localhost:3001/api/health
done

# ✅ Esperado: 100 requests OK, 1+ requests 429 Too Many Requests
```

---

## 📝 Checklist de Testes

- [ ] Frontend login/logout
- [ ] Frontend files page funciona
- [ ] Frontend jobs page funciona
- [ ] Frontend settings page funciona
- [ ] Worker recebe e processa jobs
- [ ] Cleanup tasks executam
- [ ] Health report gera
- [ ] Retry logic funciona
- [ ] Error handling apropriado
- [ ] Database integridade
- [ ] API segura (auth)
- [ ] Performance aceitável

---

## 🐛 Troubleshooting

### Frontend não carrega

```bash
# 1. Verificar se frontend está rodando
curl http://localhost:3000

# 2. Limpar cache do browser
Ctrl + Shift + Delete → Limpar cache

# 3. Verificar logs
npm run dev:web | grep -i error
```

### Worker não processa jobs

```bash
# 1. Verificar Redis
docker logs fileflow-redis

# 2. Verificar fila
redis-cli
> LLEN bull:pdf-processing:waiting

# 3. Reiniciar worker
npm run dev:workers
```

### Erro 500 no backend

```bash
# 1. Verificar logs do API
npm run dev:api | grep -i error

# 2. Verificar banco
docker logs fileflow-postgres

# 3. Limpar jobs falhados
redis-cli FLUSHDB
```

---

## ✅ Conclusão

Quando todos os testes passarem:

- ✅ Frontend está 75% completo
- ✅ Workers estão 85% completo
- ✅ Sistema está pronto para MVP testing
- ⏭️ Próximo: Testes E2E e Load testing

---

**Última atualização:** 15/02/2026  
**Tempo estimado de testes:** 2-3 horas  
**Próximo:** Automação com testes E2E
