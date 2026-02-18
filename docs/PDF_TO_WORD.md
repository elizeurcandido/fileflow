# Guia de Conversão PDF para Word

## Implementação Atual

A conversão PDF → Word está implementada com **duas abordagens**:

### Abordagem 1: Conversão Básica (Implementada) ✅

**Biblioteca:** `pdf-parse` + `docx`

**Funcionalidade:**
- Extrai texto do PDF
- Cria documento Word (.docx) com texto extraído
- Mantém estrutura de parágrafos
- Formatação básica aplicada

**Vantagens:**
- ✅ Sem dependências externas
- ✅ Gratuito
- ✅ Rápido
- ✅ Funciona offline

**Limitações:**
- ❌ Perde formatação original (negrito, itálico, cores)
- ❌ Não preserva imagens
- ❌ Não mantém tabelas
- ❌ Layout não é preservado
- ❌ Não suporta múltiplas colunas

**Quando usar:**
- PDFs simples com apenas texto
- Extração de conteúdo para edição
- Casos onde formatação não é crítica

### Abordagem 2: API Externa (Recomendada para Produção) 🔄

**APIs Sugeridas:**

#### 1. **CloudConvert** (Recomendado)
- Qualidade excelente
- Preserva formatação, imagens, tabelas
- 500 conversões grátis/mês
- $0.009 por conversão após isso

```typescript
// Já está comentado no código
const CloudConvert = require('cloudconvert');
const cloudConvert = new CloudConvert(process.env.CLOUDCONVERT_API_KEY);
```

**Como habilitar:**
1. Criar conta em https://cloudconvert.com
2. Obter API key
3. Descomentar código na função `handlePdfToWord`
4. Adicionar `CLOUDCONVERT_API_KEY` ao `.env`
5. Instalar: `npm install cloudconvert`

#### 2. **Adobe PDF Services API**
- Qualidade máxima
- Preservação perfeita de formatação
- 500 operações grátis/mês
- Depois $0.05 por conversão

```bash
npm install @adobe/pdfservices-node-sdk
```

#### 3. **Zamzar API**
- Simples de usar
- Boa qualidade
- Plano gratuito limitado

## Exemplo de Uso

### Com Conversão Básica (Atual)

```typescript
const { job } = await api.post('/files/process', {
  type: 'PDF_TO_WORD',
  inputFileIds: [pdfFileId],
  options: {
    outputName: 'documento.docx'
  }
});

// Resultado: DOCX com texto extraído
// Nota: Formatação original não preservada
```

### Com CloudConvert (Depois de configurar)

Basta usar a mesma API - a implementação mudará internamente:

```typescript
const { job } = await api.post('/files/process', {
  type: 'PDF_TO_WORD',
  inputFileIds: [pdfFileId],
  options: {
    outputName: 'documento.docx',
    preserveFormatting: true // Opção extra quando usar API externa
  }
});

// Resultado: DOCX com formatação completa preservada
```

## Custos Comparativos

| Solução | Custo/1000 conversões | Qualidade | Formatação | Imagens |
|---------|----------------------|-----------|------------|---------|
| pdf-parse + docx | $0 (gratuito) | Básica | ❌ | ❌ |
| CloudConvert | ~$9 | Excelente | ✅ | ✅ |
| Adobe PDF Services | ~$50 | Perfeita | ✅ | ✅ |
| Zamzar | ~$15 | Boa | ✅ | ✅ |

## Recomendações por Caso de Uso

### PDFs Simples (só texto)
- ✅ Use conversão básica atual
- Gratuito e suficiente

### PDFs Complexos (formatação, tabelas, imagens)
- ✅ Use CloudConvert
- Melhor custo-benefício

### Documentos Legais/Contratos
- ✅ Use Adobe PDF Services
- Máxima fidelidade

### Alto Volume (>10k/mês)
- Considere serviço dedicado
- Negocie plano empresarial

## Configuração CloudConvert

### 1. Instalar Dependência
```bash
npm install cloudconvert --workspace=workers
```

### 2. Adicionar ao .env
```env
CLOUDCONVERT_API_KEY=your_api_key_here
```

### 3. Descomentar Código
No arquivo `apps/workers/src/processors/conversion.processor.ts`, descomentar a seção:
```typescript
// OPÇÃO 2: Usar API externa (recomendado para produção)
```

### 4. Remover Conversão Básica
Comentar ou remover a seção "OPÇÃO 1".

## Monitoramento

Rastrear métricas:
- Taxa de sucesso de conversão
- Tempo médio de processamento
- Custos mensais da API
- Qualidade das conversões (feedback do usuário)

## Melhorias Futuras

1. **Detecção Automática**
   - Analisar PDF antes
   - Usar conversão básica para PDFs simples
   - Usar API externa para PDFs complexos

2. **Cache de Conversões**
   - Se mesmo PDF já foi convertido, reutilizar
   - Economizar custos de API

3. **Qualidade Configurável**
   - Permitir usuário escolher qualidade vs. custo
   - Free plan: conversão básica
   - Pro/Business: API externa

4. **Pré-visualização**
   - Mostrar preview antes de converter
   - Avisar sobre possíveis perdas

## Resolução de Problemas

### Erro: "Cannot find module 'pdf-parse'"
```bash
cd apps/workers
npm install pdf-parse docx
```

### Erro CloudConvert: "Invalid API key"
- Verificar se API key está no .env
- Confirmar que variável está sendo carregada
- Testar API key em https://cloudconvert.com/api/v2

### Conversão muito lenta
- CloudConvert: normal 5-30s dependendo do PDF
- Conversão básica: 2-5s
- Considere aumentar timeout dos jobs

### Qualidade ruim
- Conversão básica tem limitações conhecidas
- Migre para CloudConvert ou Adobe

## Suporte

Para dúvidas:
1. Verifique logs do worker
2. Teste PDF simples primeiro
3. Compare com conversão online
4. Contate suporte da API se usando serviço externo
