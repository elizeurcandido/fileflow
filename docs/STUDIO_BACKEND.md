# FileFlow Studio - Backend

## ✅ Implementado

Backend completo do FileFlow Studio para processamento visual de PDFs.

### Banco de Dados

**Tabela `pdf_templates`:**
- id, user_id, tenant_id
- name, description
- actions (JSONB)
- is_public
- created_at, updated_at

**Triggers:**
- Auto-update `updated_at`

**Views:**
- `templates_with_users` - Templates com info do usuário

### Serviços

#### TemplatesService
Gerenciamento completo de templates:

```typescript
createTemplate() // Cria template (Pro only)
getTemplates() // Lista templates do usuário + públicos
getTemplate() // Obtém template por ID
updateTemplate() // Atualiza template
deleteTemplate() // Deleta template
convertTemplateToJobOptions() // Converte actions para job
getTemplateStats() // Estatísticas
```

**Validações:**
- Plano FREE bloqueado
- Verificação de propriedade
- Mínimo 1 ação

#### StudioService
Processamento de ações de PDF:

```typescript
processStudioActions() // Aplica pipeline ao PDF
applyTemplate() // Aplica template salvo
applyActions() // Executa lista de ações
reorderPages() // Reordena páginas
rotatePage() // Gira página
deletePage() // Remove página
```

**Ações Suportadas:**
- ✅ REORDER - Reorganizar páginas
- ✅ ROTATE - Girar 90°/180°/270°
- ✅ DELETE - Remover páginas
- ✅ CROP - Cortar páginas (MediaBox + CropBox)

### Endpoints API

#### POST /studio/process
Processar ações no PDF

**Body:**
```json
{
  "fileId": "uuid",
  "actions": [
    {
      "type": "ROTATE",
      "data": { "pageId": "page-1", "rotation": 90 },
      "description": "Girou página 90°"
    }
  ]
}
```

#### Templates

- `POST /studio/templates` - Criar template
- `GET /studio/templates` - Listar templates
- `GET /studio/templates/:id` - Obter template
- `PUT /studio/templates/:id` - Atualizar
- `DELETE /studio/templates/:id` - Deletar
- `POST /studio/templates/:id/apply` - Aplicar a PDF
- `GET /studio/templates/stats/summary` - Estatísticas

### Tipos TypeScript

**Exportados de `@fileflow/types/studio`:**
- `Page` - Página individual
- `CropArea` - Área de corte
- `StudioActionType` - Enum de ações
- `PipelineAction` - Ação individual
- `Pipeline` - Pipeline completo
- `PdfTemplate` - Template salvo
- DTOs: `CreateTemplateDto`, `UpdateTemplateDto`, `ProcessStudioDto`

### Fluxo de Uso

1. **Upload PDF** → `POST /files/upload`
2. **Editar no Studio** → Frontend manipula páginas
3. **Aplicar mudanças** → `POST /studio/process`
4. **Salvar como template** (Pro) → `POST /studio/templates`
5. **Reusar template** → `POST /studio/templates/:id/apply`

### Validações

| Ação | FREE | PRO | BUSINESS |
|------|------|-----|----------|
| Processar PDF | ✅ | ✅ | ✅ |
| Salvar template | ❌ | ✅ | ✅ |
| Templates públicos | ✅ Ver | ✅ Criar | ✅ Criar |

### Implementação de Crop

O crop de páginas é feito manipulando os boxes do PDF:

**MediaBox**: Define a área física da página
**CropBox**: Define a área visível ao visualizar/imprimir

```typescript
// Coordenadas relativas (0-1) ou absolutas (pixels)
cropArea: {
  x: 0.1,      // 10% da borda esquerda
  y: 0.1,      // 10% da borda superior  
  width: 0.8,  // 80% da largura
  height: 0.8  // 80% da altura
}
```

**Conversão de Coordenadas:**
- UI usa top-left origin
- PDF usa bottom-left origin
- Conversão automática: `pdfY = pageHeight - y - height`

### Limitações Atuais

- **Merge no Studio**: Não implementado (usar endpoint dedicado)
- **Anotações/Texto**: Não implementado
- **Marcas d'água**: Não implementado

### Próximos Passos

1. Frontend React com drag-and-drop
2. Visualização de thumbnails
3. UI de gerenciamento de templates
4. Preview antes de aplicar
5. Merge múltiplos PDFs no Studio

### Integração Frontend

```typescript
// Exemplo de uso completo
const response = await api.post('/studio/process', {
  fileId: uploadedFileId,
  actions: [
    // Girar primeira página
    { 
      type: 'ROTATE', 
      data: { pageId: 'page-1', rotation: 90 },
      description: 'Girou página 1 em 90°'
    },
    // Cortar segunda página (remover bordas)
    { 
      type: 'CROP', 
      data: { 
        pageId: 'page-2', 
        cropArea: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 }
      },
      description: 'Cortou 10% das bordas'
    },
    // Remover terceira página
    { 
      type: 'DELETE', 
      data: { pageId: 'page-3' },
      description: 'Removeu página 3'
    },
    // Reordenar
    { 
      type: 'REORDER', 
      data: { fromIndex: 0, toIndex: 2 },
      description: 'Moveu primeira para última'
    },
  ]
});

// Salvar como template (Pro)
const template = await api.post('/studio/templates', {
  name: 'Meu Workflow',
  description: 'Gira primeira página, corta bordas e remove página 3',
  actions: studioActions,
  isPublic: false
});
```

## Status

- ✅ Migrations SQL
- ✅ Tipos TypeScript
- ✅ Templates Service  
- ✅ Studio Service
- ✅ Controller REST
- ✅ Module integrado
- ✅ Crop implementado (MediaBox)
- 🔄 Frontend pendente
