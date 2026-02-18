# 🎯 Integração Stripe - Fluxo Completo

## 📁 Arquivos Criados

### Frontend (Next.js API Routes)

1. **`/api/billing/checkout/credits/route.ts`** - Checkout de Créditos
2. **`/api/billing/checkout/subscription/route.ts`** - Checkout de Assinaturas
3. **`/api/webhooks/stripe/route.ts`** - Webhook Handler
4. **`/app/billing/page.tsx`** - UI Refatorada (TypeScript strict)

## 🔄 Fluxo End-to-End

### 1. Compra de Créditos

```mermaid
sequenceDiagram
    participant U as Usuário
    participant F as Frontend
    participant API as Next.js API
    participant S as Stripe
    participant W as Webhook
    participant B as Backend NestJS

    U->>F: Clica no pacote
    F->>API: POST /api/billing/checkout/credits
    API->>API: Valida preço (segurança)
    API->>S: Cria Checkout Session
    S-->>API: Retorna URL
    API-->>F: checkoutUrl
    F->>S: Redireciona usuário
    U->>S: Paga com cartão
    S->>W: checkout.session.completed
    W->>B: POST /api/billing/credits/add
    B->>B: Atualiza saldo no DB
    B-->>W: Success
    S-->>U: Redireciona para /billing?success=true
```

### 2. Upgrade de Plano

```mermaid
sequenceDiagram
    participant U as Usuário
    participant F as UpgradeModal
    participant API as Next.js API
    participant S as Stripe
    participant W as Webhook

    U->>F: Seleciona plano + período
    F->>API: POST /api/billing/checkout/subscription
    API->>S: Cria Subscription Session
    S-->>API: checkoutUrl
    F->>S: Redireciona
    U->>S: Paga
    S->>W: customer.subscription.created
    W->>Backend: Atualiza subscription
```

## ⚙️ Configuração

### 1. Instalar Stripe SDK

```bash
cd apps/web
npm install stripe
```

### 2. Configurar Variáveis de Ambiente

```env
# .env.local (apps/web)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLIC_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_APP_URL=http://localhost:3000
BACKEND_URL=http://localhost:4000
INTERNAL_API_KEY=your-secret-key
```

### 3. Testar webhooks localmente

```bash
# Terminal 1: Iniciar Stripe CLI
stripe listen --forward-to localhost:3000/api/webhooks/stripe

# Terminal 2: Copiar webhook secret exibido
# whsec_... -> adicionar ao .env.local

# Terminal 3: Iniciar app
npm run dev
```

### 4. Configurar Webhook no Dashboard (Produção)

1. Ir em: https://dashboard.stripe.com/webhooks
2. Adicionar endpoint: `https://yourdomain.com/api/webhooks/stripe`
3. Selecionar eventos:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`

## 🔐 Segurança Implementada

### ✅ Validação de Preços
- Preços **sempre validados no backend**
- Frontend só envia `packageId`, backend define o valor

### ✅ Validação de Assinatura Webhook
```typescript
event = stripe.webhooks.constructEvent(body, sig, endpointSecret);
```

### ✅ Autenticação Interna
- Webhook → Backend usa `x-api-key` header
- Previne chamadas não-autorizadas

## 📊 Dados no Metadata

### Créditos
```typescript
metadata: {
  type: 'CREDIT_PURCHASE',
  userId: 'user_123',
  teamId: 'team_456',
  creditsAmount: '200',
  bonusAmount: '20'
}
```

### Assinaturas
```typescript
metadata: {
  type: 'subscription',
  planId: 'plan_pro',
  planSlug: 'pro',
  teamId: 'team_456',
  userId: 'user_123',
  billingPeriod: 'yearly'
}
```

## 🧪 Testar Pagamento

### Cartões de Teste Stripe

```
Sucesso: 4242 4242 4242 4242
Falha: 4000 0000 0000 0002
3D Secure: 4000 0025 0000 3155

CVC: qualquer 3 dígitos
Data: qualquer data futura
```

## 🚀 Próximos Passos

1. **Backend NestJS**: Criar endpoint `/api/billing/credits/add`
2. **Backend NestJS**: Criar endpoint `/api/billing/subscription/sync`
3. **Autenticação**: Substituir mocks por NextAuth/Clerk
4. **Testes**: Testar fluxo completo em desenvolvimento
5. **Produção**: Configurar webhook no Stripe Dashboard

## 📝 Melhorias Implementadas

### Frontend (`billing/page.tsx`)
- ✅ **TypeScript Strict**: 12 interfaces definidas
- ✅ **Promise.allSettled**: Carregamento resiliente
- ✅ **Loading Granular**: Spinner por pacote (UX)
- ✅ **Formatadores**: `Intl.NumberFormat` e `Intl.DateTimeFormat`
- ✅ **Error Handling**: Feedback visual individual

### API Routes
- ✅ **Validação Server-Side**: Preços validados antes da sessão
- ✅ **Webhook Seguro**: Assinatura verificada
- ✅ **Idempotência**: Stripe retenta automaticamente em caso de falha
- ✅ **Logs Estruturados**: Console com emojis para debug

## 🎨 UX Implementada

1. **Compra de Créditos**
   - Clique no card → Spinner no próprio card
   - Outros cards ficam disabled
   - Redirecionamento suave para Stripe

2. **Billing Page**
   - Skeleton loading inicial
   - Cada seção carrega independentemente
   - Erros mostrados inline (não quebra página)

3. **Success/Cancel**
   - Query params: `?success=true` ou `?canceled=true`
   - Pode mostrar toast/banner com base nisso
