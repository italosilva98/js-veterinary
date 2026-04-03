# Arquitetura de Hospedagem — VetAnest

## Decisão Arquitetural: Custo Mínimo Absoluto

---

## 1 · Arquitetura Recomendada

```
┌─────────────────────────────────────────────────────────────────────┐
│                          AWS Cloud                                  │
│                                                                     │
│  ┌──────────┐     ┌──────────────┐     ┌──────────────────────┐    │
│  │    S3    │────▶│  CloudFront  │────▶│   Usuário (Browser)  │    │
│  │ (Angular)│     │   (CDN/SSL)  │     │                      │    │
│  └──────────┘     └──────────────┘     └──────────┬───────────┘    │
│                                                    │ API calls      │
│                                                    ▼                │
│                                        ┌──────────────────┐        │
│                                        │  API Gateway v2  │        │
│                                        │   (HTTP API)     │        │
│                                        └────────┬─────────┘        │
│                                                 │                   │
│                                                 ▼                   │
│                                        ┌──────────────────┐        │
│                                        │  AWS Lambda      │        │
│                                        │  (Node.js 22)    │        │
│                                        │  NestJS + Prisma │        │
│                                        └────────┬─────────┘        │
│                                                 │                   │
└─────────────────────────────────────────────────┼───────────────────┘
                                                  │ Connection Pool
                                                  ▼
                                         ┌──────────────────┐
                                         │  Neon PostgreSQL  │
                                         │  (Free Tier)      │
                                         │  Auto-suspend     │
                                         └──────────────────┘
```

---

## 2 · Estimativa de Custo Mensal

### Perfil de uso: 1 usuário, ~200 requests/dia, ~5MB de dados

| Serviço | Free Tier | Uso Estimado | Custo/mês |
|---|---|---|---|
| **S3** (frontend ~5MB) | 5 GB | ~5 MB | **$0.01** |
| **CloudFront** | 1 TB/mês transferência | ~100 MB/mês | **$0.00** |
| **API Gateway HTTP API** | 1M requests/mês (12 meses) | ~6.000 req/mês | **$0.00** |
| **Lambda** | 1M requests + 400K GB-s/mês (**permanente**) | ~6.000 req × 1s × 256MB = 1.5K GB-s | **$0.00** |
| **Neon PostgreSQL** | 0.5 GB storage, 191h compute/mês | ~10 MB, ~30h compute | **$0.00** |
| **Route 53** (domínio) | — | 1 hosted zone | **$0.50** |
| **ACM** (SSL) | Gratuito | 1 certificado | **$0.00** |
| | | **TOTAL** | **~$0.50-1.00/mês** |

> **Após 12 meses**: API Gateway perde free tier → +$0.01/mês (irrelevante).  
> Lambda free tier é **permanente** na conta AWS.  
> Neon free tier é **permanente**.

---

## 3 · Justificativa de Cada Escolha

### 3.1 — Frontend: S3 + CloudFront

- **S3**: Armazena o bundle Angular (~5MB). Custo desprezível.
- **CloudFront**: CDN global, HTTPS gratuito via ACM, cache automático. Free tier de 1TB é astronomicamente maior que o necessário.
- **Alternativa descartada**: Amplify Hosting (mais caro, abstração desnecessária).

### 3.2 — Backend: Lambda + API Gateway HTTP API

**Por que Lambda?**
- Scale-to-zero: Não paga quando não usa (perfeito para 1 usuário).
- Free tier permanente de 1M requests/mês — você nunca vai chegar nem perto.
- Sem servidor para gerenciar, sem patches, sem custo fixo.

**Por que API Gateway v2 (HTTP API) e NÃO v1 (REST API)?**
- HTTP API é **70% mais barato** ($1/M vs $3.50/M requests).
- Latência menor (~10ms vs ~30ms de overhead).
- Suporta JWT authorizers, CORS nativo, e é suficiente para este caso.

**Cold Start — Node.js é naturalmente rápido:**
- Node.js no Lambda tem cold start de **~200-500ms** — sem necessidade de SnapStart ou otimizações especiais.
- NestJS com Express adiciona ~100-200ms ao cold start (total ~400-700ms, praticamente imperceptível).
- Cold start só ocorre após **~15 minutos de inatividade** do Lambda.
- **5-15x mais rápido** que Kotlin/JVM no cold start.

**Configuração recomendada do Lambda:**
```
Runtime:        nodejs22.x
Memory:         256 MB (suficiente para Node.js — metade do JVM)
Timeout:        30 segundos
Handler:        lambda.handler
Architecture:   arm64 (Graviton — 20% mais barato que x86)
```

### 3.3 — Banco de Dados: Neon PostgreSQL (Free Tier)

**Por que Neon e não RDS?**

| Critério | RDS PostgreSQL | Neon PostgreSQL |
|---|---|---|
| Free tier | 12 meses apenas | **Permanente** |
| Custo após free tier | ~$15-25/mês (db.t3.micro) | $0 (enquanto no free tier) |
| Auto-suspend | ❌ (always-on) | ✅ (após 5 min de inatividade) |
| Storage | 20 GB SSD | 0.5 GB (mais que suficiente) |
| Branching | ❌ | ✅ (ótimo para dev/staging) |
| Connection pooling | Precisa de PgBouncer | **Built-in** (essencial para Lambda) |
| Wake-up time | N/A | ~500ms (primeira query) |

**Por que não DynamoDB?**
- DynamoDB free tier também é permanente e custaria $0.
- **MAS**: requer redesenhar completamente o modelo de dados (NoSQL).
- As queries do VetAnest são relacionais (JOINs clínica↔anestesia, agregações por mês, ordenação por data para FIFO).
- O custo de reescrever a lógica de negócio + manter complexidade > custo de Neon (que é $0).
- **Não vale a pena** para economizar $0.

**Limites do Free Tier do Neon:**
- 0.5 GB storage → VetAnest usa ~10 MB. **50x de margem**.
- 191 compute-hours/mês → ~6.4h/dia. Para 1 usuário fazendo ~200 queries/dia, usa ~30 min de compute. **38x de margem**.
- 1 projeto, 10 branches.
- Auto-suspend após 5 min de inatividade → perfeito para uso esporádico.

---

## 4 · Conexão Lambda ↔ Neon

A integração Lambda + PostgreSQL exige cuidado com **connection pooling**, pois cada invocação Lambda pode abrir uma conexão.

### Solução: Neon Connection Pooler (built-in)

Neon oferece um proxy PgBouncer integrado. Use a connection string de **pooling**:

```
postgresql://user:pass@ep-xxx-pooler.us-east-1.aws.neon.tech/vetanest?sslmode=require&pgbouncer=true&connect_timeout=10
```

**No `.env` do NestJS (Prisma):**
```env
DATABASE_URL="postgresql://user:pass@ep-xxx-pooler.us-east-1.aws.neon.tech/vetanest?sslmode=require&pgbouncer=true&connect_timeout=10"
```

> O Prisma gerencia o connection pool automaticamente. Com `pgbouncer=true`, o Prisma ajusta a connection handling para funcionar corretamente com PgBouncer.

---

## 5 · Deploy Pipeline (CI/CD)

```
GitHub Repository
       │
       ▼
  GitHub Actions
       │
       ├──── Frontend ────▶ npm build → aws s3 sync → CloudFront invalidation
       │
       └──── Backend  ────▶ npm build → zip dist/ → aws lambda deploy
```

### GitHub Actions — Frontend (.github/workflows/deploy-frontend.yml)
```yaml
name: Deploy Frontend
on:
  push:
    branches: [main]
    paths: ['src/**', 'angular.json', 'package.json']

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - run: npm run build -- --configuration=production
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-east-1
      - run: aws s3 sync dist/projeto-js/browser s3://${{ vars.S3_BUCKET }} --delete
      - run: aws cloudfront create-invalidation --distribution-id ${{ vars.CF_DIST_ID }} --paths "/*"
```

### GitHub Actions — Backend (.github/workflows/deploy-backend.yml)
```yaml
name: Deploy Backend
on:
  push:
    branches: [main]
    paths: ['backend/**']

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: cd backend && npm ci
      - run: cd backend && npx prisma generate
      - run: cd backend && npm run build
      - run: cd backend && npm run package:lambda
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-east-1
      - run: |
          aws lambda update-function-code \
            --function-name vetanest-api \
            --zip-file fileb://backend/vetanest-api.zip
```

---

## 6 · Adaptações Necessárias no Backend (Prompt)

Para rodar em **Lambda** ao invés de um servidor tradicional, o backend precisa de adaptações:

### 6.1 — Dependência: @vendia/serverless-express

```json
// package.json (já incluso no prompt do backend)
{
  "dependencies": {
    "@vendia/serverless-express": "^4.12.0"
  }
}
```

Isso permite que o NestJS (Express) rode dentro do Lambda, recebendo eventos do API Gateway e convertendo para Express `req/res`.

### 6.2 — Handler Lambda (lambda.ts)

```typescript
import { configure as serverlessExpress } from '@vendia/serverless-express';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './src/app.module';
import { ValidationPipe } from '@nestjs/common';

let cachedServer: any;

async function bootstrap() {
  if (!cachedServer) {
    const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.enableCors({ origin: process.env.CORS_ORIGIN || '*', credentials: true });
    await app.init();
    cachedServer = serverlessExpress({ app: app.getHttpAdapter().getInstance() });
  }
  return cachedServer;
}

export const handler = async (event: any, context: any, callback: any) => {
  const server = await bootstrap();
  return server(event, context, callback);
};
```

> **Nota**: A instância NestJS é cacheada (`cachedServer`). Após o primeiro cold start, invocações subsequentes reutilizam a mesma instância — latência de **~5-20ms**.

### 6.3 — Variáveis de Ambiente no Lambda

```
DATABASE_URL=postgresql://user:pass@ep-xxx-pooler.neon.tech/vetanest?sslmode=require&pgbouncer=true
NODE_ENV=production
CORS_ORIGIN=https://vetanest.example.com
```

### 6.4 — Build e Package

```bash
# Build
npm run build

# Gerar Prisma Client
npx prisma generate

# Empacotar para Lambda
cd dist && zip -r ../vetanest-api.zip . && cd ..
zip -r vetanest-api.zip node_modules/ prisma/schema.prisma

# Deploy
aws lambda update-function-code \
  --function-name vetanest-api \
  --zip-file fileb://vetanest-api.zip
```

---

## 7 · Infraestrutura como Código (IaC)

Recomendo **AWS CDK (TypeScript)** ou **Terraform** para provisionar tudo. Abaixo, um resumo dos recursos:

```
Resources:
  # Frontend
  - S3 Bucket (vetanest-frontend)
  - CloudFront Distribution (origin: S3, HTTPS, custom domain)
  - ACM Certificate (*.vetanest.com.br ou similar)

  # Backend  
  - Lambda Function (vetanest-api, nodejs22.x, arm64, 256MB)
  - API Gateway v2 HTTP API (routes: ANY /api/v1/{proxy+})
  - IAM Role (lambda execution role)

  # DNS (opcional)
  - Route 53 Hosted Zone
  - A Record → CloudFront (frontend)
  - A Record → API Gateway (api.vetanest.com.br)

  # Secrets
  - SSM Parameter Store (DATABASE_URL)
```

---

## 8 · Ambientes

| Ambiente | Frontend | Backend | Banco |
|---|---|---|---|
| **Local** | `ng serve` (localhost:4200) | NestJS local `npm run start:dev` (localhost:3000) | Docker PostgreSQL local |
| **Produção** | S3 + CloudFront | Lambda + API Gateway | Neon branch `main` |

> Neon suporta **branching gratuito** — você pode ter uma branch `dev` isolada que não afeta produção, ideal para testes.

---

## 9 · Segurança

### 9.1 — Autenticação (Futuro)
Para uma v1 de uso pessoal, pode-se usar uma **API Key** simples no API Gateway:
- API Gateway suporta API Keys nativamente (custo: $0).
- Enviar no header `x-api-key` do Angular.
- Impede que terceiros acessem sua API.

Para evolução futura, considere:
- **Cognito User Pool** (free tier: 50K MAU) para login com email/senha.

### 9.2 — Dados Sensíveis
- Credenciais do Neon: armazenar no **AWS Systems Manager Parameter Store** (gratuito) ou **Secrets Manager** ($0.40/secret/mês).
- Nunca commitar credenciais no repositório.

### 9.3 — CORS
Configurar no API Gateway E no NestJS (`app.enableCors()`):
- Permitir apenas o domínio do CloudFront (ou `*` em dev).

---

## 10 · Monitoramento (Custo Zero)

| Ferramenta | O que monitora | Custo |
|---|---|---|
| **CloudWatch Logs** | Logs do Lambda | Free tier: 5 GB/mês |
| **CloudWatch Metrics** | Invocations, errors, duration | Free tier: 10 custom metrics |
| **Lambda Insights** | Performance detalhada | Opcional, $0 no free tier |
| **Neon Dashboard** | Compute hours, storage, queries | Incluso no free tier |

---

## 11 · Comparativo de Alternativas Descartadas

| Arquitetura | Custo/mês | Por que descartada? |
|---|---|---|
| **EC2 + RDS** | $20-40 | Always-on = desperdício para 1 usuário |
| **ECS Fargate + RDS** | $25-50 | Mais caro que EC2, mesmos problemas |
| **Lightsail** | $3.50-7 | Barato mas always-on, sem scale-to-zero |
| **Lambda + RDS** | $15-25 | RDS free tier expira em 12 meses |
| **Lambda + Aurora Serverless** | $45+ | Mínimo 0.5 ACU = caro |
| **Lambda + DynamoDB** | $0 | Custo zero MAS requer redesign NoSQL completo |
| **App Runner** | $5-15 | Precisa mínimo 0.25 vCPU when running |
| **Vercel + Supabase** | $0 | Viável mas exige Next.js, não Angular puro |
| **▶ Lambda + Neon** | **$0-1** | **Vencedor: custo mínimo, mantém PostgreSQL** |

---

## 12 · Riscos e Mitigações

| Risco | Probabilidade | Mitigação |
|---|---|---|
| Neon muda free tier | Baixa | Migrar dados para RDS ou Supabase (dump/restore) |
| Cold start Lambda > 1s | Baixa | Node.js cold start ~400-700ms. Se inaceitável, usar Provisioned Concurrency ($$$) |
| Neon wake-up lento | Baixa | ~500ms é aceitável. Cache de conexão no Lambda ajuda |
| Custo cresce com mais usuários | Baixa (app pessoal) | Se crescer, Lambda/Neon escalam automaticamente |
| Vendor lock-in Neon | Média | PostgreSQL padrão, migrar é um `pg_dump`/`pg_restore` |

---

## 13 · Resumo Executivo

```
╔══════════════════════════════════════════════════════════╗
║                 CUSTO MENSAL TOTAL                       ║
║                                                          ║
║   Frontend (S3 + CloudFront):     ~$0.01                ║
║   Backend (Lambda + API GW):      ~$0.00                ║
║   Banco (Neon PostgreSQL):        ~$0.00                ║
║   DNS (Route 53):                 ~$0.50                ║
║                                                          ║
║   ══════════════════════════════════                     ║
║   TOTAL:  ~$0.50 - $1.00/mês                            ║
║                                                          ║
║   vs. Arquitetura tradicional:    ~$25-50/mês           ║
║   Economia:                       ~96-98%               ║
╚══════════════════════════════════════════════════════════╝
```

---

## 14 · Próximos Passos

1. **Criar conta no Neon** (neon.tech) → provisionar database `vetanest`
2. **Adaptar o prompt do backend** para incluir AWS Lambda handler + SnapStart + Neon connection config
3. **Gerar o backend completo**
4. **Configurar AWS**: S3, CloudFront, Lambda, API Gateway (CDK ou manual)
5. **Deploy frontend** → S3
6. **Deploy backend** → Lambda
7. **Adaptar frontend** → trocar URLs dos services de localStorage para API
