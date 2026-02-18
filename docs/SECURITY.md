# Security System - FileFlow

Sistema completo de segurança para uploads, storage e acesso a arquivos.

## Componentes

### 1. Upload Validation (`upload-validator.service.ts`)

**Validações:**
- ✅ MIME type checking (magic bytes, não header)
- ✅ Limite de tamanho por plano
- ✅ Validação de estrutura PDF
- ✅ Hash SHA256 para deduplicação
- ✅ Detecção de extensões duplas suspeitas
- ✅ Verificação de caracteres perigosos

**Uso:**
```typescript
const validation = await uploadValidator.validateFile(file, 'pro');
if (!validation.valid) {
  throw new BadRequestException(validation.error);
}
```

---

### 2. Malware Scanner (`malware-scanner.service.ts`)

**Features:**
- 🦠 Integração com ClamAV
- 🔒 Fail-secure (rejeita se scanner offline)
- 📊 Estatísticas de detecção
- ⚡ Scan de buffer ou arquivo
- ✅ Integrado ao fluxo real de upload em `files.service.ts`
- ✅ Bloqueia upload com `400` (infectado) e `503` (scanner indisponível)

**Docker Setup:**
```bash
docker run -d -p 3310:3310 clamav/clamav
```

**Env vars:**
```env
CLAMAV_HOST=localhost
CLAMAV_PORT=3310
```

---

### 3. Encryption (`encryption.service.ts`)

**Dupla criptografia:**
1. **Application-level:** AES-256-GCM
2. **S3 Server-side:** SSE-S3

**Gerar chave:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**Env var:**
```env
ENCRYPTION_KEY=<64-char-hex>
```

---

### 4. Signed URLs (`signed-url.service.ts`)

**URLs temporárias:**
- 🔗 FREE: 30 minutos
- 🔗 PRO: 2 horas
- 🔗 BUSINESS: 24 horas

**Uso:**
```typescript
const url = await signedUrlService.generateDownloadUrl(
  bucket,
  key,
  3600, // 1 hora
  'filename.pdf'
);
```

---

### 5. Auto-Deletion (`auto-deletion.service.ts`)

**Cron jobs:**
- **Hourly:** Deletar arquivos expirados
- **Daily 2AM:** Deletar permanentemente (30+ dias)
- **Weekly:** Limpar jobs falhos antigos
- **Monthly:** Limpar logs de API antigos

---

### 6. Captcha (`captcha.service.ts`)

**reCAPTCHA v3:**
- 🤖 Apenas plano FREE
- 📊 Score threshold: 0.5
- ⚡ Guard automático

**Env vars:**
```env
RECAPTCHA_SECRET_KEY=<secret>
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=<site-key>
```

**Frontend:**
```tsx
import { useReCaptcha } from 'next-recaptcha-v3';

const { executeRecaptcha } = useReCaptcha();
const token = await executeRecaptcha('upload');
```

---

### 7. Rate Limiting

**Configuração:**
- **Short:** 10 req/segundo
- **Medium:** 100 req/minuto
- **Long:** 1000 req/hora

**Uso:**
```typescript
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 3, ttl: 60000 } })
async uploadFile() { }
```

---

## Limites por Plano

| Feature | FREE | PRO | BUSINESS |
|---------|------|-----|----------|
| Max file size | 15MB | 200MB | 500MB |
| Max files/day | 10 | 1,000 | Unlimited |
| Captcha | Required | No | No |
| URL expiration | 30min | 2hours | 24hours |
| Retention | 1 day | 7 days | 30 days |

---

## Security Checklist

- [x] MIME type validation (magic bytes)
- [x] File size limits
- [x] Malware scanning (ClamAV)
- [x] Double encryption (App + S3)
- [x] Signed URLs (temporary)
- [x] Auto-deletion (TTL)
- [x] Rate limiting
- [x] Captcha (FREE plan)
- [x] Input sanitization
- [x] Audit logging

---

## Testing

### MIME Spoofing Test
```bash
# Renomear .exe para .pdf
cp malware.exe fake.pdf
curl -X POST -F "file=@fake.pdf" /upload
# Expected: 400 - MIME não corresponde
```

### Malware Test
```bash
# EICAR test file
curl -X POST -F "file=@eicar.txt" /upload
# Expected: 400 - Malware detectado
```

### Scanner Offline Test
```bash
# Parar ClamAV e tentar upload
curl -X POST -F "file=@sample.pdf" /upload
# Expected: 503 - Malware scan unavailable, upload blocked for security
```

### Size Limit Test
```bash
# File > 15MB (FREE)
curl -X POST -F "file=@large_file.pdf" /upload
# Expected: 400 - Arquivo muito grande
```

### Rate Limit Test
```bash
for i in {1..20}; do curl /files/list; done
# Expected: 429 after limit
```

---

## Production Checklist

- [ ] ClamAV deployed and running
- [ ] Virus definitions updated
- [ ] Encryption key generated (32 bytes)
- [ ] S3 SSE enabled
- [ ] reCAPTCHA keys configured
- [ ] Rate limits tuned
- [ ] Cron jobs scheduled
- [ ] Monitoring alerts set up
- [ ] Backup encryption keys
- [ ] Test malware detection

---

## Monitoring

**Key Metrics:**
- Malware detection rate
- Captcha failure rate
- Rate limit hits
- File deletion stats
- Upload rejection reasons

**Alerts:**
- ClamAV offline
- High malware detection rate
- Encryption errors
- S3 upload failures

## Secrets Governance

Operational hardening for secrets management (provider, rotation, access policy, audit): see docs/SECRETS_HARDENING.md.
