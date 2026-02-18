# FileFlow Cloud - Histórico de Processamentos

Sistema completo de gerenciamento de histórico com funcionalidades de nuvem.

## Funcionalidades Implementadas

### ✅ His Backend

#### 1. **Versionamento de Jobs**
- Campo `version` em cada job
- `parent_job_id` para rastrear reprocessamentos
- Função SQL para buscar todas as versões de um job

#### 2. **TTL Automático por Plano**
- FREE: 24 horas
- PRO: 7 dias  
- BUSINESS: 30 dias
- Campo `expires_at` calculado automaticamente ao criar job

#### 3. **HistoryService**

**Métodos disponíveis:**
```typescript
getHistory(tenantId, filters) // Lista com paginação
getJobDetails(jobId, tenantId) // Detalhes completos
getDownloadLink(jobId, tenantId) // URL assinada S3
reprocessJob(jobId, tenantId, userId, options) // Criar nova versão
getVersions(jobId, tenantId) // Listar todas as versões
deleteJob(jobId, tenantId) // Deletar job e arquivos
```

#### 4. **Cleanup Automático**

**Cron Jobs:**
- **A cada hora (0 * * * *)**: Limpar arquivos expirados
- **Todo dia às 9h (0 9 * * *)**: Notificar expiração em 24h
- **Todo domingo às 3h (0 3 * * 0)**: Deletar jobs falhos >30 dias

**Processo de limpeza:**
1. Buscar jobs com `expires_at < NOW()`
2. Deletar arquivo do S3
3. Deletar registro do arquivo
4. Marcar job como `EXPIRED`
5. Log de ações

## Endpoints API

### `GET /api/history`
Lista histórico com filtros

**Query Params:**
- `tool` - PDF_MERGE, PDF_SPLIT, etc
- `status` - COMPLETED, FAILED, PENDING
- `startDate` - ISO 8601
- `endDate` - ISO 8601
- `page` - Número da página (default: 1)
- `limit` - Items por página (default: 20)

**Response:**
```json
{
  "success": true,
  "data": {
    "jobs": [...],
    "total": 150,
    "page": 1,
    "totalPages": 8
  }
}
```

### `GET /api/history/:jobId`
Detalhes de um job

### `GET /api/history/:jobId/download`
Gerar link de download temporário

**Response:**
```json
{
  "success": true,
  "data": {
    "downloadUrl": "https://s3.../signed-url",
    "expiresIn": 3600,
    "fileName": "merged.pdf",
    "fileSize": 1024000
  }
}
```

### `POST /api/history/:jobId/reprocess`
Reprocessar job anterior

**Body:**
```json
{
  "options": {
    "outputName": "merged-v2.pdf"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "jobId": "new-uuid",
    "parentJobId": "original-uuid",
    "version": 2,
    "status": "PENDING"
  }
}
```

### `GET /api/history/:jobId/versions`
Listar todas as versões

### `DELETE /api/history/:jobId`
Deletar job permanentemente

## Banco de Dados

### Campos Adicionados a `jobs`
```sql
version INTEGER DEFAULT 1
parent_job_id UUID REFERENCES jobs(id)
expires_at TIMESTAMP
```

### View `job_history`
Agregação de dados para histórico com informações de disponibilidade

### Função `get_job_versions()`
Retorna árvore de versões de um job

## Uso

### Obter Histórico
```typescript
const response = await api.get('/api/history', {
  params: {
    tool: 'PDF_MERGE',
    status: 'COMPLETED',
    page: 1,
    limit: 20
  }
});
```

### Download de Arquivo
```typescript
const { data } = await api.get(`/api/history/${jobId}/download`);
window.open(data.downloadUrl);
```

### Reprocessar 1-Clique
```typescript
const { data } = await api.post(`/api/history/${jobId}/reprocess`);
console.log(`Nova versão criada: v${data.version}`);
```

## Versionamento

Cada reprocessamento cria uma nova versão:
- v1: Job original
- v2: Primeiro reprocessamento  
- v3: Segundo reprocessamento
- Etc...

Todas as versões compartilham mesmo `parent_job_id`

## Próximos Passos

### Frontend (Pendente)
1. Dashboard de histórico
2. Cards de jobs com status visual
3. Filtros interativos
4. Botões de download e reprocessar
5. Indicador de expiração
6. Modal de detalhes

### Melhorias Futuras
- Notificações por email
- Estatísticas visuais (gráficos)
- Exportar histórico (CSV)
- Busca por nome de arquivo
- Tags/categorias personalizadas
- Compartilhamento de arquivos
