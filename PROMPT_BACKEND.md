# Prompt — Backend Completo VetAnest (Node.js + TypeScript + NestJS + Prisma)

Assuma o papel de **desenvolvedor backend sênior especialista em Node.js, TypeScript e NestJS**. Crie o backend completo para a aplicação **VetAnest** — sistema de gestão financeira para um anestesista veterinário autônomo. O frontend Angular 20 já existe e consome uma API REST; sua tarefa é implementar **toda** a camada backend que o substituirá (atualmente usa localStorage).

**Contexto de deploy**: A aplicação será hospedada em **AWS Lambda** (via `@vendia/serverless-express`) com **API Gateway HTTP API v2** e banco **Neon PostgreSQL** (serverless). O design deve ser otimizado para cold start mínimo e scale-to-zero.

---

## 1 · Visão Geral do Produto

O sistema gerencia:
- **Clínicas** parceiras (cadastro, ativação/inativação)
- **Anestesias** realizadas em cada clínica (com valor, data, observação e pagamento)
- **Gastos** pessoais e empresariais
- **Dashboard** com resumos mensais e por clínica
- **Faturamento** com processamento de pagamentos nos modos FIFO e Específico, incluindo cálculo de excedente

---

## 2 · Stack Tecnológica

| Camada | Tecnologia |
|---|---|
| Linguagem | **TypeScript 5.x** (strict mode) |
| Runtime | **Node.js 22** (AWS Lambda runtime `nodejs22.x`) |
| Framework | **NestJS 11** |
| Banco de dados | **Neon PostgreSQL** (serverless, free tier) |
| ORM | **Prisma 6** (schema, migrations, client, type safety) |
| Validação | **class-validator + class-transformer** |
| Documentação | **@nestjs/swagger** (Swagger UI / OpenAPI 3) |
| Testes | **Jest + Supertest + @testcontainers/postgresql** |
| Build | **npm** (package.json scripts) |
| AWS Lambda | **@vendia/serverless-express** (adapter Express → Lambda) |
| IaC (opcional) | **AWS CDK** ou **Serverless Framework** |
| Containerização local | **docker-compose.yml** (PostgreSQL para dev)  |

**Observação**: Utilize **arquitetura hexagonal / ports & adapters** com separação clara entre domain, application e infrastructure.

---

## 3 · Entidades e Relacionamentos

### 3.1 — Clinica

```
Clinica {
  id          : String  (UUID, PK, gerado automaticamente via @default(uuid()))
  nome        : String  (not null, max 120)
  contato     : String  (not null, max 50)
  endereco    : String? (nullable, max 255)
  ativo       : Boolean (default true)
  criadoEm    : DateTime (gerado automaticamente, @default(now()))
  atualizadoEm: DateTime (atualizado automaticamente, @updatedAt)
  anestesias  : Anestesia[] (relação OneToMany)
}
```

- Uma Clinica possui **0..N** Anestesias (relação 1:N).
- Não possui campo `saldo` — excedente é calculado dinamicamente.

### 3.2 — Anestesia

```
Anestesia {
  id             : String   (UUID, PK, gerado automaticamente via @default(uuid()))
  data           : DateTime (not null, tipo DATE)
  clinicaId      : String   (FK → Clinica, not null)
  clinica        : Clinica  (relação @relation)
  valor          : Decimal  (not null, >= 0, @db.Decimal(10,2))
  valorPago      : Decimal  (nullable, >= 0, @db.Decimal(10,2), default 0)
  dataPagamento  : DateTime? (nullable, tipo DATE)
  meioPagamento  : MeioPagamento? (nullable, enum)
  observacao     : String?  (nullable, max 500)
  criadoEm       : DateTime (gerado automaticamente, @default(now()))
  atualizadoEm   : DateTime (atualizado automaticamente, @updatedAt)
}
```

**Enum MeioPagamento**: `PIX`, `DINHEIRO`

**Regras de domínio (implementar em domain service/helper):**
- `valorPendente = Math.max(0, valor - (valorPago ?? 0))`
- `isPaga = (valorPago ?? 0) >= valor`
- `excedente = Math.max(0, (valorPago ?? 0) - valor)` — quando o pagamento excede o valor da anestesia

> **IMPORTANTE**: Prisma retorna `Decimal` como `Prisma.Decimal` (baseado em decimal.js). Converta para `number` nos DTOs de resposta usando `.toNumber()`. Nos cálculos internos, manter precisão com `Decimal`.

### 3.3 — Gasto

```
Gasto {
  id          : String  (UUID, PK, gerado automaticamente via @default(uuid()))
  data        : DateTime (not null, tipo DATE)
  categoria   : CategoriaGasto (not null, enum)
  descricao   : String  (not null, max 255)
  valor       : Decimal (not null, > 0, @db.Decimal(10,2))
  criadoEm    : DateTime (gerado automaticamente, @default(now()))
  atualizadoEm: DateTime (atualizado automaticamente, @updatedAt)
}
```

**Enum CategoriaGasto**: `PESSOAL`, `EMPRESA`

---

## 4 · API REST — Endpoints

**Base path**: `/api/v1`  
**Content-Type**: `application/json`  
**Formato de datas**: ISO 8601 (`LocalDate` como `"2026-01-15"`, `Instant` como `"2026-01-15T10:30:00Z"`)  
**Valores monetários**: números com 2 casas decimais (nunca strings)

### 4.1 — Clínicas (`/api/v1/clinicas`)

| Método | Path | Descrição |
|---|---|---|
| `GET` | `/` | Listar todas as clínicas (com query param `?ativo=true` opcional) |
| `GET` | `/{id}` | Buscar clínica por ID |
| `POST` | `/` | Criar nova clínica |
| `PUT` | `/{id}` | Atualizar clínica |
| `DELETE` | `/{id}` | Excluir clínica (soft delete → `ativo = false`, ou hard delete se não houver anestesias) |

**Request Body (POST/PUT):**
```json
{
  "nome": "Pet Life Veterinária",
  "contato": "11999887766",
  "endereco": "Rua das Flores, 123",
  "ativo": true
}
```

**Response Body:**
```json
{
  "id": "uuid",
  "nome": "Pet Life Veterinária",
  "contato": "11999887766",
  "endereco": "Rua das Flores, 123",
  "ativo": true,
  "criadoEm": "2025-01-15T00:00:00Z",
  "atualizadoEm": "2025-01-15T00:00:00Z"
}
```

### 4.2 — Anestesias (`/api/v1/anestesias`)

| Método | Path | Descrição |
|---|---|---|
| `GET` | `/` | Listar todas (query params: `clinicaId`, `inicio`, `fim`) |
| `GET` | `/{id}` | Buscar por ID |
| `GET` | `/com-clinica` | Listar com nome da clínica incluído (`AnestesiaComClinicaDTO`) |
| `GET` | `/clinica/{clinicaId}` | Listar por clínica específica |
| `POST` | `/` | Criar nova anestesia |
| `PUT` | `/{id}` | Atualizar anestesia |
| `DELETE` | `/{id}` | Excluir anestesia |
| `PATCH` | `/{id}/pagamento` | Registrar pagamento individual |
| `PATCH` | `/{id}/estorno` | Estornar pagamento (zerar valorPago, limpar dataPagamento e meioPagamento) |

**Request Body — Criar/Atualizar (POST/PUT):**
```json
{
  "data": "2026-01-15",
  "clinicaId": "uuid-da-clinica",
  "valor": 350.00,
  "valorPago": 350.00,
  "dataPagamento": "2026-01-15",
  "meioPagamento": "PIX",
  "observacao": "Castração canino grande porte"
}
```

**Request Body — Registrar Pagamento (PATCH /{id}/pagamento):**
```json
{
  "valorPago": 700.00,
  "dataPagamento": "2026-01-20",
  "meioPagamento": "PIX"
}
```
> **IMPORTANTE**: `valorPago` é o valor TOTAL pago acumulado (não incremental). O frontend calcula o novo total e envia. Pode ser MAIOR que `valor` (excedente).

**Response Body (inclui campos calculados):**
```json
{
  "id": "uuid",
  "data": "2026-01-15",
  "clinicaId": "uuid-da-clinica",
  "clinicaNome": "Pet Life Veterinária",
  "valor": 350.00,
  "valorPago": 350.00,
  "valorPendente": 0.00,
  "paga": true,
  "dataPagamento": "2026-01-15",
  "meioPagamento": "PIX",
  "observacao": "Castração canino grande porte",
  "criadoEm": "2026-01-15T00:00:00Z",
  "atualizadoEm": "2026-01-15T00:00:00Z"
}
```

### 4.3 — Gastos (`/api/v1/gastos`)

| Método | Path | Descrição |
|---|---|---|
| `GET` | `/` | Listar todos (query params: `inicio`, `fim`, `categoria`) |
| `GET` | `/{id}` | Buscar por ID |
| `POST` | `/` | Criar novo gasto |
| `PUT` | `/{id}` | Atualizar gasto |
| `DELETE` | `/{id}` | Excluir gasto |

**Request Body:**
```json
{
  "data": "2026-01-05",
  "categoria": "EMPRESA",
  "descricao": "Anestésicos (Propofol, Isoflurano)",
  "valor": 450.00
}
```

### 4.4 — Dashboard (`/api/v1/dashboard`)

| Método | Path | Descrição |
|---|---|---|
| `GET` | `/resumo?mesAno=2026-01` | Resumo geral do mês |
| `GET` | `/resumo-por-clinica?mesAno=2026-01` | Resumo agrupado por clínica |

**Response — Resumo Geral:**
```json
{
  "totalFaturado": 3380.00,
  "totalAnestesias": 10,
  "totalPendente": 2780.00,
  "totalPago": 600.00,
  "totalGastos": 1630.00,
  "gastosEmpresa": 1480.00,
  "gastosPessoal": 150.00,
  "lucroLiquido": -1030.00
}
```

**Regras de cálculo do Dashboard:**
- `totalFaturado` = soma de `anestesia.valor` do mês
- `totalAnestesias` = count de anestesias do mês
- `totalPago` = soma de `anestesia.valorPago` do mês (inclui valores excedentes)
- `totalPendente` = soma de `max(0, valor - (valorPago ?: 0))` de cada anestesia do mês
- `totalGastos` = soma de `gasto.valor` do mês
- `gastosEmpresa` = soma de gastos com `categoria = EMPRESA` do mês
- `gastosPessoal` = soma de gastos com `categoria = PESSOAL` do mês
- `lucroLiquido` = `totalPago - totalGastos`
- O filtro por mês usa `data >= primeiroDiaMes AND data <= ultimoDiaMes`

**Response — Resumo por Clínica:**
```json
[
  {
    "clinicaId": "uuid",
    "clinicaNome": "Pet Life Veterinária",
    "quantidadeAnestesias": 3,
    "valorTotal": 1090.00,
    "valorPago": 350.00,
    "valorPendente": 740.00
  }
]
```
> Ordenado por `valorTotal` DESC.

### 4.5 — Faturamento / Pagamentos (`/api/v1/faturamento`)

| Método | Path | Descrição |
|---|---|---|
| `GET` | `/clinicas-com-pendencia` | Clínicas com total pendente > 0 ou excedente > 0 |
| `GET` | `/pendente/{clinicaId}` | Total pendente de uma clínica (across ALL anestesias) |
| `GET` | `/excedente/{clinicaId}` | Total excedente de uma clínica |
| `GET` | `/historico/{clinicaId}` | Anestesias pendentes agrupadas por mês (mais antigo primeiro) |
| `POST` | `/pagamento-fifo` | Processar pagamento no modo FIFO |
| `POST` | `/pagamento-especifico` | Processar pagamento em anestesia específica |
| `GET` | `/pagamentos-recentes` | Anestesias pagas nos últimos 30 dias |
| `POST` | `/preview-fifo` | Simular distribuição de pagamento FIFO (sem persistir) |

**Request — Pagamento FIFO:**
```json
{
  "clinicaId": "uuid",
  "valorPago": 1500.00,
  "dataPagamento": "2026-01-20",
  "meioPagamento": "PIX"
}
```

**Request — Pagamento Específico:**
```json
{
  "anestesiaId": "uuid",
  "valorPago": 700.00,
  "dataPagamento": "2026-01-20",
  "meioPagamento": "DINHEIRO"
}
```

---

## 5 · Regras de Negócio Detalhadas

### 5.1 — Cálculo de Pendente por Clínica (getTotalPendente)

```
totalPendente(clinicaId) = max(0, sum(valor) - sum(valorPago ?: 0))
```

- Considera **TODAS** as anestesias da clínica (não apenas as não pagas).
- Se a soma dos valores pagos exceder a soma dos valores, o pendente é 0 (não negativo).
- Isso garante que um pagamento **excedente** em uma anestesia reduz o pendente global da clínica.

### 5.2 — Cálculo de Excedente por Clínica (getTotalExcedente)

```
totalExcedente(clinicaId) = sum(max(0, (valorPago ?: 0) - valor)) para cada anestesia
```

- Soma individual por anestesia: cada anestesia que teve `valorPago > valor` contribui com a diferença.

### 5.3 — Modo de Pagamento FIFO

1. Buscar todas as anestesias **pendentes** da clínica (`valorPendente > 0`), ordenadas por `data ASC` (mais antigas primeiro).
2. Distribuir o `valorPago` iterativamente:
   - Para cada anestesia (da mais antiga à mais nova): `alocado = min(valorRestante, valorPendente)`
   - Atualizar `anestesia.valorPago = (anestesia.valorPago ?: 0) + alocado`
   - `valorRestante -= alocado`
   - Se `valorRestante == 0`, parar.
3. Se sobrar `valorRestante > 0` após todas as anestesias:
   - Este é o **excedente**. Deve ser registrado na **última anestesia processada** (adicionar ao `valorPago` dela).
   - A mensagem de retorno deve informar o excedente.
4. Atualizar `dataPagamento` e `meioPagamento` em cada anestesia tocada.
5. **Atomicidade**: Todo o processamento deve ser uma única transação (`@Transactional`).

### 5.4 — Modo de Pagamento Específico

1. Receber `anestesiaId` e `valorPago`.
2. O `valorPago` enviado é o **novo valor total pago acumulado** (frontend calcula: `existente + novo`).
3. Pode exceder `anestesia.valor` — isso gera excedente.
4. Atualizar `anestesia.valorPago`, `dataPagamento`, `meioPagamento`.

### 5.5 — Estorno de Pagamento

1. Zerar `valorPago` (set 0).
2. Limpar `dataPagamento` (set null).
3. Limpar `meioPagamento` (set null).

### 5.6 — Preview FIFO (Simulação)

Mesma lógica do FIFO mas **sem persistir**. Retornar:
```json
{
  "distribuicao": [
    {
      "mes": "Setembro 2025",
      "mesAno": "2025-09",
      "valorAlocado": 750.00,
      "anestesiasAfetadas": 2
    },
    {
      "mes": "Outubro 2025",
      "mesAno": "2025-10",
      "valorAlocado": 750.00,
      "anestesiasAfetadas": 3
    }
  ],
  "excedenteRestante": 0.00
}
```

### 5.7 — Histórico por Mês

Agrupar anestesias pendentes da clínica por mês/ano:
```json
[
  {
    "mes": "Setembro 2025",
    "mesAno": "2025-09",
    "anestesias": [...],
    "totalMes": 750.00,
    "totalPendenteDoMes": 750.00
  }
]
```
Ordenado do mais antigo para o mais novo.

---

## 6 · Estrutura do Projeto (Arquitetura Hexagonal)

```
vetanest-api/
├── package.json
├── tsconfig.json
├── tsconfig.build.json
├── nest-cli.json
├── .env                              # Variáveis locais (não comitar)
├── .env.example                      # Template de variáveis
├── docker-compose.yml                # PostgreSQL local para dev
├── lambda.ts                         # Entry point AWS Lambda
├── prisma/
│   ├── schema.prisma                 # Schema do banco (models, enums, relações)
│   ├── seed.ts                       # Seed data (35 anestesias, 5 clínicas, 19 gastos)
│   └── migrations/                   # Gerado pelo Prisma Migrate
├── src/
│   ├── main.ts                       # Bootstrap NestJS (dev local)
│   ├── app.module.ts                 # Root module
│   │
│   ├── domain/                       # 🔷 DOMAIN LAYER (puro, sem dependências externas)
│   │   ├── models/
│   │   │   ├── clinica.model.ts      # Interfaces/tipos do domínio
│   │   │   ├── anestesia.model.ts    # Inclui MeioPagamento enum
│   │   │   ├── gasto.model.ts        # Inclui CategoriaGasto enum
│   │   │   └── dashboard.model.ts    # DashboardResumo, ResumoClinica
│   │   ├── services/
│   │   │   ├── anestesia-domain.service.ts  # getValorPendente, isAnestesiaPaga, getExcedente
│   │   │   └── faturamento-domain.service.ts # Lógica FIFO pura, preview, cálculos
│   │   └── ports/                    # Interfaces (contracts)
│   │       ├── clinica.repository.port.ts
│   │       ├── anestesia.repository.port.ts
│   │       └── gasto.repository.port.ts
│   │
│   ├── application/                  # 🔶 APPLICATION LAYER (use cases / services)
│   │   ├── services/
│   │   │   ├── clinica.service.ts
│   │   │   ├── anestesia.service.ts
│   │   │   ├── gasto.service.ts
│   │   │   ├── dashboard.service.ts
│   │   │   └── faturamento.service.ts  # Orquestra domain + repository
│   │   └── dto/
│   │       ├── clinica/
│   │       │   ├── create-clinica.dto.ts     # class-validator decorators
│   │       │   ├── update-clinica.dto.ts     # PartialType(CreateClinicaDto)
│   │       │   └── clinica-response.dto.ts
│   │       ├── anestesia/
│   │       │   ├── create-anestesia.dto.ts
│   │       │   ├── update-anestesia.dto.ts
│   │       │   ├── anestesia-response.dto.ts
│   │       │   ├── anestesia-com-clinica-response.dto.ts
│   │       │   ├── pagamento.dto.ts          # PagamentoRequest
│   │       │   └── pagamento-fifo.dto.ts     # PagamentoFifoRequest
│   │       ├── gasto/
│   │       │   ├── create-gasto.dto.ts
│   │       │   ├── update-gasto.dto.ts
│   │       │   └── gasto-response.dto.ts
│   │       ├── dashboard/
│   │       │   ├── dashboard-resumo.dto.ts
│   │       │   └── resumo-clinica.dto.ts
│   │       └── faturamento/
│   │           ├── faturamento-clinica.dto.ts
│   │           ├── historico-mes.dto.ts
│   │           └── preview-fifo.dto.ts
│   │
│   ├── infrastructure/               # 🔴 INFRASTRUCTURE LAYER (adapters)
│   │   ├── database/
│   │   │   ├── prisma.service.ts     # PrismaClient lifecycle (onModuleInit/Destroy)
│   │   │   ├── prisma.module.ts      # Global module
│   │   │   └── repositories/
│   │   │       ├── prisma-clinica.repository.ts    # Implements ClinicaRepositoryPort
│   │   │       ├── prisma-anestesia.repository.ts  # Implements AnestesiaRepositoryPort
│   │   │       └── prisma-gasto.repository.ts      # Implements GastoRepositoryPort
│   │   ├── config/
│   │   │   └── cors.config.ts
│   │   └── filters/
│   │       ├── http-exception.filter.ts            # Global exception filter
│   │       └── prisma-exception.filter.ts          # Prisma-specific errors (P2002, P2025, etc.)
│   │
│   └── web/                          # 🟢 WEB LAYER (controllers / API)
│       └── controllers/
│           ├── clinica.controller.ts
│           ├── anestesia.controller.ts
│           ├── gasto.controller.ts
│           ├── dashboard.controller.ts
│           └── faturamento.controller.ts
│
├── test/
│   ├── unit/
│   │   ├── clinica.service.spec.ts
│   │   ├── anestesia.service.spec.ts
│   │   ├── gasto.service.spec.ts
│   │   ├── dashboard.service.spec.ts
│   │   ├── faturamento.service.spec.ts       # Mínimo 8 cenários (FIFO, específico, excedente, estorno)
│   │   └── faturamento-domain.service.spec.ts # Lógica pura de FIFO/preview
│   ├── integration/
│   │   ├── clinica.e2e-spec.ts
│   │   ├── faturamento.e2e-spec.ts           # Testcontainers + Prisma + PostgreSQL real
│   │   └── setup.ts                           # Bootstrap Testcontainers
│   └── jest-e2e.json
```

---

## 7 · Prisma Schema

```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum MeioPagamento {
  PIX
  DINHEIRO
}

enum CategoriaGasto {
  PESSOAL
  EMPRESA
}

model Clinica {
  id           String      @id @default(uuid())
  nome         String      @db.VarChar(120)
  contato      String      @db.VarChar(50)
  endereco     String?     @db.VarChar(255)
  ativo        Boolean     @default(true)
  criadoEm     DateTime    @default(now()) @map("criado_em")
  atualizadoEm DateTime    @updatedAt @map("atualizado_em")
  anestesias   Anestesia[]

  @@map("clinicas")
  @@index([ativo])
}

model Anestesia {
  id             String          @id @default(uuid())
  data           DateTime        @db.Date
  clinicaId      String          @map("clinica_id")
  clinica        Clinica         @relation(fields: [clinicaId], references: [id])
  valor          Decimal         @db.Decimal(10, 2)
  valorPago      Decimal?        @default(0) @map("valor_pago") @db.Decimal(10, 2)
  dataPagamento  DateTime?       @map("data_pagamento") @db.Date
  meioPagamento  MeioPagamento?  @map("meio_pagamento")
  observacao     String?         @db.VarChar(500)
  criadoEm       DateTime        @default(now()) @map("criado_em")
  atualizadoEm   DateTime        @updatedAt @map("atualizado_em")

  @@map("anestesias")
  @@index([clinicaId])
  @@index([data])
  @@index([dataPagamento])
}

model Gasto {
  id           String         @id @default(uuid())
  data         DateTime       @db.Date
  categoria    CategoriaGasto
  descricao    String         @db.VarChar(255)
  valor        Decimal        @db.Decimal(10, 2)
  criadoEm     DateTime       @default(now()) @map("criado_em")
  atualizadoEm DateTime       @updatedAt @map("atualizado_em")

  @@map("gastos")
  @@index([data])
  @@index([categoria])
}
```

> **IMPORTANTE**: O Prisma gera e roda as migrations automaticamente via `npx prisma migrate dev`. Não é necessário escrever SQL manualmente. O schema acima produz tabelas equivalentes às migrations Flyway que estavam definidas anteriormente.

---

## 8 · Configuração

### 8.1 — Variáveis de Ambiente (.env)

```env
# Desenvolvimento local
DATABASE_URL="postgresql://vetanest:vetanest@localhost:5432/vetanest?schema=public"
NODE_ENV=development
PORT=3000
CORS_ORIGIN=http://localhost:4200

# Produção (Lambda) — configurar no AWS Console / SSM Parameter Store
# DATABASE_URL="postgresql://user:pass@ep-xxx.us-east-1.aws.neon.tech/vetanest?sslmode=require"
# NODE_ENV=production
# CORS_ORIGIN=https://vetanest.example.com
```

### 8.2 — Neon PostgreSQL Connection (Produção)

```typescript
// prisma.service.ts — Configuração otimizada para Lambda + Neon
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({
      datasources: {
        db: {
          url: process.env.DATABASE_URL,
        },
      },
      // Otimizações para Lambda
      log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

### 8.3 — Configuração Neon (connection pooling)

Na connection string do Neon, usar a URL de **pooling** (PgBouncer built-in):
```
postgresql://user:pass@ep-xxx-pooler.us-east-1.aws.neon.tech/vetanest?sslmode=require&pgbouncer=true&connect_timeout=10
```

O `?pgbouncer=true` é essencial para Lambda — evita esgotar conexões do Neon.

---

## 9 · AWS Lambda Adapter

### 9.1 — Lambda Entry Point (lambda.ts)

```typescript
// lambda.ts
import { configure as serverlessExpress } from '@vendia/serverless-express';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './src/app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

let cachedServer: any;

async function bootstrap() {
  if (!cachedServer) {
    const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });

    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }));
    app.enableCors({
      origin: process.env.CORS_ORIGIN || '*',
      methods: 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      credentials: true,
    });

    // Swagger (apenas em dev, opcional em prod)
    if (process.env.NODE_ENV !== 'production') {
      const config = new DocumentBuilder()
        .setTitle('VetAnest API')
        .setDescription('API de gestão financeira para anestesista veterinário')
        .setVersion('1.0')
        .build();
      SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
    }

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

### 9.2 — Build para Lambda

```json
// package.json — scripts relevantes
{
  "scripts": {
    "build": "nest build",
    "build:lambda": "nest build && cp -r node_modules dist/ && cp prisma/schema.prisma dist/prisma/",
    "start": "nest start",
    "start:dev": "nest start --watch",
    "start:prod": "node dist/main",
    "prisma:generate": "prisma generate",
    "prisma:migrate": "prisma migrate dev",
    "prisma:seed": "ts-node prisma/seed.ts",
    "test": "jest",
    "test:e2e": "jest --config ./test/jest-e2e.json",
    "package:lambda": "npm run build:lambda && cd dist && zip -r ../vetanest-api.zip ."
  }
}
```

### 9.3 — Configuração Lambda (AWS CLI ou CDK)

```bash
# Criar a Lambda
aws lambda create-function \
  --function-name vetanest-api \
  --runtime nodejs22.x \
  --architecture arm64 \
  --memory-size 256 \
  --timeout 30 \
  --handler lambda.handler \
  --zip-file fileb://vetanest-api.zip \
  --environment "Variables={DATABASE_URL=postgresql://...,NODE_ENV=production,CORS_ORIGIN=https://vetanest.example.com}"

# API Gateway HTTP API
aws apigatewayv2 create-api \
  --name vetanest-api \
  --protocol-type HTTP \
  --target arn:aws:lambda:us-east-1:ACCOUNT:function:vetanest-api
```

---

## 10 · CORS

Configurar CORS para permitir:
- Origins: `http://localhost:4200` (dev), domínio CloudFront (prod) — configurável via `CORS_ORIGIN` env
- Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS
- Headers: `*`
- Credentials: true

Implementar via `app.enableCors()` no bootstrap E no API Gateway (headers automáticos).

---

## 11 · Tratamento de Erros

### Global Exception Filter (`http-exception.filter.ts`)

Resposta padronizada para erros:
```json
{
  "timestamp": "2026-01-15T10:30:00Z",
  "status": 404,
  "error": "Not Found",
  "message": "Clínica não encontrada com id: uuid",
  "path": "/api/v1/clinicas/uuid"
}
```

### Prisma Exception Filter (`prisma-exception.filter.ts`)

Mapear erros do Prisma para HTTP:
| Código Prisma | Cenário | HTTP Status |
|---|---|---|
| `P2002` | Unique constraint violation | 409 Conflict |
| `P2025` | Record not found | 404 Not Found |
| `P2003` | Foreign key constraint failed | 400 Bad Request |

### HTTP Status por cenário:

| Cenário | HTTP Status |
|---|---|
| Recurso não encontrado | 404 |
| Validação falhou (class-validator) | 400 |
| Regra de negócio violada | 422 |
| Erro interno | 500 |

Usar `@nestjs/common` exceptions: `NotFoundException`, `BadRequestException`, `UnprocessableEntityException`.

---

## 12 · Seed Data (prisma/seed.ts)

Implementar seed que popula dados iniciais **apenas se o banco estiver vazio** (`await prisma.clinica.count() === 0`).

Configurar no `package.json`:
```json
{
  "prisma": {
    "seed": "ts-node prisma/seed.ts"
  }
}
```

Executar com: `npx prisma db seed`

### 5 Clínicas:
| Nome | Contato | Endereço | Ativo |
|---|---|---|---|
| Pet Life Veterinária | 11999887766 | Rua das Flores, 123 - Centro | ✅ |
| VetCare Centro Veterinário | 11988776655 | Av. Brasil, 456 - Jardins | ✅ |
| AnimaVet 24h | 11977665544 | Rua dos Animais, 789 - Vila Nova | ✅ |
| Clínica São Francisco | 11966554433 | Praça Central, 50 - Centro | ✅ |
| PetShop & Vet Amigo Fiel | 11955443322 | Rua do Comércio, 200 | ❌ |

### 35 Anestesias (Set/2025 → Jan/2026):
- **Janeiro 2026** (10): mix de pagas e pendentes, valores entre R$250–R$450
- **Dezembro 2025** (10): algumas pagas, maioria pendente
- **Novembro 2025** (6): maioria pendente
- **Outubro 2025** (5): cli_002 muito atrasada (3 pendentes)
- **Setembro 2025** (4): cli_002 com 2 pendentes muito atrasadas

Observações: devem conter descrições de procedimentos (castração, ortopédica, mastectomia, herniorrafia, etc.).

### 19 Gastos (Nov/2025 → Jan/2026):
- Categorias: combustível, medicamentos, equipamentos, material
- Mix de `EMPRESA` (maioria) e `PESSOAL`

---

## 13 · Requisitos de Testes

### 13.1 — Testes Unitários (Services) — Jest

- CRUD completo de cada entidade (mock do `PrismaService`)
- `FaturamentoService`:
  - FIFO com múltiplas anestesias pendentes — verificar ordem de alocação
  - FIFO com excedente — verificar que sobra é registrada
  - Pagamento específico com valor exato
  - Pagamento específico com excedente
  - Estorno completo
  - Cálculo de `getTotalPendente` e `getTotalExcedente`
  - Preview FIFO sem persistência
- `FaturamentoDomainService` (lógica pura, sem mocks):
  - Distribuição FIFO correta
  - Preview com múltiplos meses

### 13.2 — Testes de Integração (E2E) — Supertest + Testcontainers

```typescript
// test/integration/setup.ts
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { execSync } from 'child_process';

let container;

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:16-alpine').start();
  process.env.DATABASE_URL = container.getConnectionUri();
  execSync('npx prisma migrate deploy', { env: process.env });
});

afterAll(async () => {
  await container.stop();
});
```

- Testes E2E com PostgreSQL real via Testcontainers
- Mínimo 3 cenários de integração:
  1. Fluxo completo de criação de clínica + anestesia + pagamento FIFO
  2. Pagamento específico com excedente
  3. Dashboard com dados reais

---

## 14 · docker-compose.yml (Desenvolvimento Local)

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: vetanest
      POSTGRES_USER: vetanest
      POSTGRES_PASSWORD: vetanest
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

volumes:
  postgres_data:
```

> O backend roda localmente com `npm run start:dev` (sem container). Apenas o PostgreSQL roda em Docker para desenvolvimento.

---

## 15 · Dependências (package.json)

```json
{
  "dependencies": {
    "@nestjs/common": "^11.0.0",
    "@nestjs/core": "^11.0.0",
    "@nestjs/platform-express": "^11.0.0",
    "@nestjs/swagger": "^8.0.0",
    "@prisma/client": "^6.0.0",
    "@vendia/serverless-express": "^4.12.0",
    "class-transformer": "^0.5.1",
    "class-validator": "^0.14.1",
    "reflect-metadata": "^0.2.2",
    "rxjs": "^7.8.1"
  },
  "devDependencies": {
    "@nestjs/cli": "^11.0.0",
    "@nestjs/testing": "^11.0.0",
    "@testcontainers/postgresql": "^10.0.0",
    "@types/express": "^5.0.0",
    "@types/jest": "^29.5.0",
    "@types/node": "^22.0.0",
    "jest": "^29.7.0",
    "prisma": "^6.0.0",
    "supertest": "^7.0.0",
    "testcontainers": "^10.0.0",
    "ts-jest": "^29.2.0",
    "ts-node": "^10.9.0",
    "typescript": "^5.7.0"
  }
}
```

---

## 16 · Checklist de Entrega

- [ ] Projeto NestJS buildável (`npm run build`)
- [ ] Prisma schema com todas as entidades e relações
- [ ] Migrations geradas e funcionais (`npx prisma migrate dev`)
- [ ] CRUD completo para Clinica, Anestesia, Gasto
- [ ] Endpoints de Dashboard com cálculos corretos
- [ ] Endpoints de Faturamento (FIFO, Específico, Preview, Estorno)
- [ ] Validação com `class-validator` em todos os DTOs de request
- [ ] Tratamento global de exceções (HttpExceptionFilter + PrismaExceptionFilter)
- [ ] CORS configurado (local + produção)
- [ ] Swagger UI funcional em `/api/docs`
- [ ] Seed data funcional (`npx prisma db seed`)
- [ ] Lambda entry point (`lambda.ts`) com `@vendia/serverless-express`
- [ ] docker-compose.yml funcional (PostgreSQL local)
- [ ] Testes unitários para FaturamentoService (mínimo 8 cenários)
- [ ] Testes de integração com Testcontainers (mínimo 3 cenários)
- [ ] README.md com instruções de setup (local + deploy Lambda)

---

## 17 · Observações Finais

- Use **TypeScript strict mode** (`"strict": true` no `tsconfig.json`).
- Use **DTOs separados** para request e response (nunca exponha o model Prisma diretamente na API).
- Todos os **valores monetários** devem usar `Prisma.Decimal` internamente e `number` nos DTOs de resposta (com 2 casas decimais).
- O `FaturamentoService` é o serviço mais complexo — deve ser bem testado e transacional (usar `prisma.$transaction()`).
- Mapeie nomes de tabela/colunas para **snake_case** via `@@map` / `@map` no Prisma schema.
- Implemente **paginação** nos endpoints de listagem (opcionais) usando `skip`/`take` do Prisma.
- Para a arquitetura hexagonal: **domain** não importa nada de `@nestjs` nem `@prisma/client`. Services do domain recebem dados puros (interfaces). Apenas a camada infrastructure conhece o Prisma.
- O `PrismaService` deve ser um **Global Module** para evitar imports repetidos.
- Use `prisma.$transaction()` no modo **interactive** para o processamento FIFO (garante atomicidade).
- Considere usar `Decimal.js` (já incluso no Prisma) para cálculos monetários internos.

---

**Gere todo o código-fonte completo, arquivo por arquivo, pronto para uso. Não omita implementações — cada arquivo deve estar 100% funcional.**
