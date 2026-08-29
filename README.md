# Velora

> Ecossistema de marketplace Velora, composto por API Gateway, Checkout Service e infraestrutura de mensageria com RabbitMQ.

## Estado do repositório

Este repositorio contem os seguintes componentes:

- [`api-gateway`](./api-gateway): ponto de entrada HTTP, autenticacao e integracao com servicos internos.
- [`checkout-service`](./checkout-service): servico NestJS que inicializa a integracao de eventos com RabbitMQ.
- [`messaging-service`](./messaging-service): infraestrutura local do RabbitMQ via Docker Compose.

Os servicos de usuarios, produtos e pagamentos continuam externos ao repositorio. Para que login, cadastro e verificacoes de saude remotas funcionem, seus respectivos servicos precisam estar acessiveis nos enderecos configurados.

## Arquitetura

```mermaid
flowchart TB
    Client[Cliente ou aplicacao] --> Gateway[API Gateway :3005]
    Gateway --> Users[Users Service]
    Gateway -. preparado para integracao .-> Products[Products Service]
    Gateway --> Checkout[Checkout Service :3003]
    Gateway -. preparado para integracao .-> Payments[Payments Service]

    Checkout --> Broker[RabbitMQ :5672]
    Payments -. integracao futura .-> Broker
```

| Componente | Estado | Responsabilidade |
| --- | --- | --- |
| API Gateway | Implementado | Entrada HTTP, autenticacao, documentacao, politicas de borda e integracao HTTP. |
| Users Service | Externo | Recebe login, cadastro e validacao de sessao. |
| Products Service | Externo | Catalogo e produtos. |
| Checkout Service | Em desenvolvimento | Inicializa a conexao com RabbitMQ e disponibiliza uma interface para publicar eventos. Ainda nao expoe rotas de checkout. |
| Payments Service | Planejado | Processamento de pagamentos. |
| RabbitMQ | Implementado para desenvolvimento local | Comunicacao assincrona orientada a eventos, executada com Docker Compose. |

## Recursos implementados

- Swagger/OpenAPI em `/api`.
- Login e cadastro encaminhados ao Users Service.
- Cliente HTTP reutilizavel para encaminhar requisicoes e propagar `X-user-id`, `X-user-role` e `X-user-email` quando houver contexto de usuario.
- Circuit breaker e estrategias de fallback para limitar falhas em dependencias externas.
- Endpoint de saude do gateway com verificacao remota de usuarios, produtos e pedidos.
- Validacao global de payloads: propriedades fora dos DTOs sao rejeitadas.
- Helmet, CORS configuravel, logs de requisicao e rate limiting global.
- DTOs de autenticacao com validacao de e-mail e senha de pelo menos seis caracteres.
- Guardas, decorators e estrategia JWT disponiveis para uso por rotas protegidas futuras.
- Checkout Service com validacao global de payloads, CORS e conexao tolerante a falhas com RabbitMQ.
- Publicacao de mensagens persistentes em exchanges RabbitMQ do tipo `topic`.

## Tecnologias

- Node.js 20+
- TypeScript e NestJS 11
- TypeScript e NestJS 12 no Checkout Service
- pnpm
- Passport e JWT
- Swagger / OpenAPI
- Axios via `@nestjs/axios` e RxJS
- Zod, `class-validator` e `class-transformer`
- Helmet, CORS e `@nestjs/throttler`
- Jest e Biome
- Vitest, TypeORM, PostgreSQL e RabbitMQ
- Docker Compose

## Resiliencia e observabilidade

O gateway possui componentes comuns para lidar com indisponibilidade de dependencias e consultar seu estado de saude:

- [Circuit Breaker](./api-gateway/docs/circuit-breaker.md): limita chamadas a dependencias que falham repetidamente.
- [Fallback](./api-gateway/docs/fallback.md): define respostas alternativas, incluindo cache em memoria e respostas padrao.
- [Retry](./api-gateway/docs/retry.md): repete operações assíncronas com backoff exponencial e jitter.
- [Timeout](./api-gateway/docs/timeout.md): limita o tempo de espera das chamadas remotas.
- [Health Check](./api-gateway/docs/health.md): consulta o endpoint `/health` dos servicos configurados e mantem o ultimo resultado em memoria.
- [Proxy Service](./api-gateway/docs/proxy.md): descreve o encaminhamento de requisições, propagação de contexto e composição das camadas de resiliência.

## Como executar

### Pre-requisitos

- Node.js 20 ou superior
- pnpm
- Docker Engine com Docker Compose v2
- Um Users Service acessivel, caso queira testar `/auth/login` ou `/auth/register`

### 1. Inicie o RabbitMQ

```bash
cd messaging-service
docker compose up -d
```

O broker AMQP fica disponivel em `amqp://admin:admin@localhost:5672` e o painel de gerenciamento em `http://localhost:15672`.

### 2. Inicie o Checkout Service

```bash
cd checkout-service
pnpm install
cp .env.sample .env
pnpm start:dev
```

O servico e iniciado em `http://localhost:3003`. Configure as variaveis de banco de dados e servicos externos no `.env` antes de adicionar fluxos de checkout que dependam delas.

### 3. Inicie o API Gateway

```bash
cd api-gateway
pnpm install
cp .env.sample .env
```

Configure o `.env` para o seu ambiente. O arquivo de exemplo contem os valores abaixo:

```env
PORT="3005"
JWT_SECRET="your_jwt_secret_key"
USERS_SERVICE_URL="http://localhost:3000"
PRODUCTS_SERVICE_URL="http://localhost:3001"
CHECKOUT_SERVICE_URL="http://localhost:3003"
PAYMENT_SERVICE_URL="http://localhost:3004"
CORS_ORIGIN="*"
RATE_LIMIT_SHORT=10
RATE_LIMIT_MEDIUM=100
RATE_LIMIT_LONG=1000
```

Use uma chave JWT forte fora do ambiente local e restrinja `CORS_ORIGIN` aos dominios autorizados em producao.

Inicie o gateway em desenvolvimento:

```bash
pnpm start:dev
```

O servico fica disponivel em `http://localhost:3005` e o Swagger em `http://localhost:3005/api`.

## Rotas expostas

| Metodo | Rota | Comportamento |
| --- | --- | --- |
| `GET` | `/` | Retorna `Hello World!`, confirmando que o gateway respondeu. |
| `GET` | `/health` | Retorna o estado do gateway e consulta `/health` nos servicos de usuarios, produtos e pedidos. Uma dependencia indisponivel aparece como `unhealthy`. |
| `POST` | `/auth/login` | Valida `email` e `password`, aplica limite de cinco requisicoes por minuto e encaminha para `POST {USERS_SERVICE_URL}/login`. |
| `POST` | `/auth/register` | Valida os dados, aplica limite de cinco requisicoes por minuto e encaminha para `POST {USERS_SERVICE_URL}/auth/register`. |

Exemplo de login:

```bash
curl --request POST http://localhost:3005/auth/login \
  --header 'Content-Type: application/json' \
  --data '{"email":"voce@exemplo.com","password":"sua-senha"}'
```

## Scripts de qualidade

No diretorio `api-gateway`, execute:

```bash
pnpm check      # lint, formatacao e verificacoes do Biome
pnpm test       # testes unitarios
pnpm test:e2e   # testes de integracao
pnpm build      # compilacao de producao
```

No diretorio `checkout-service`, execute:

```bash
pnpm lint       # analise estatica com Oxlint
pnpm test       # testes unitarios com Vitest
pnpm test:e2e   # testes de integracao com Vitest
pnpm build      # compilacao de producao
```

## Estrutura

```text
velora/
├── README.md
├── api-gateway/
    ├── src/
    │   ├── config/                 # CORS, Helmet, Swagger e destinos dos servicos
    │   ├── domain/
    │   │   ├── auth/               # controller, DTOs, servico, estrategia e decorators
    │   │   └── proxy/              # cliente HTTP para servicos internos
    │   ├── guards/                 # JWT, sessao, papeis e rate limiting
    │   ├── middleware/logging/     # logs HTTP
    │   ├── _tests/                 # testes unitarios adicionais
    │   ├── app.controller.ts       # rotas raiz e health check
    │   └── main.ts                 # bootstrap da aplicacao
    ├── test/                       # testes e2e
    ├── .env.sample
    └── package.json
├── checkout-service/
│   ├── src/
│   │   ├── domain/events/           # abstracoes e integracao RabbitMQ
│   │   ├── config/                  # configuracao de banco de dados
│   │   ├── app.module.ts
│   │   └── main.ts
│   ├── .env.sample
│   └── package.json
└── messaging-service/
    ├── docker-compose.yml           # RabbitMQ com painel de gerenciamento
    └── README.md
```

## Proximos passos arquiteturais

- Implementar os fluxos HTTP e regras de negocio de checkout.
- Implementar os servicos de usuarios, produtos e pagamentos em repositorios ou pacotes independentes.
- Expor rotas de proxy para catalogo, checkout e pagamentos conforme seus contratos forem definidos.
- Formalizar contratos de eventos e conectar produtores e consumidores aos fluxos de checkout e pagamento.
- Aplicar os guardas JWT, sessao e papeis nas rotas que exigirem autenticacao.
- Corrigir os diagnosticos do Biome e ampliar os testes de comportamento e integracao.

---

Feito para o ecossistema de marketplace Velora.
