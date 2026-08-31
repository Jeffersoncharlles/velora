# Velora

Ecossistema de marketplace em desenvolvimento, composto por servicos NestJS e mensageria RabbitMQ.

## Estado atual

O repositorio contem cinco componentes locais:

| Componente | Porta padrao | Estado atual |
| --- | --- | --- |
| `api-gateway` | `3005` | Gateway HTTP com Swagger, autenticacao por proxy e verificacoes de saude. |
| `users-service` | `3000` | Cadastro, login JWT, consulta de usuarios, health check e Swagger. |
| `checkout-service` | `3003` | Publica pedidos de pagamento no RabbitMQ e expoe uma rota de teste. |
| `payments-service` | `3004` | Consome pedidos de pagamento, envia falhas para DLQ e expoe operacoes de administracao da DLQ. |
| `messaging-service` | `5672` / `15672` | RabbitMQ local via Docker Compose. |

O fluxo de pagamento atual e orientado a eventos:

```mermaid
flowchart LR
    Client[Cliente] --> Gateway[API Gateway]
    Gateway -->|auth e usuarios| Users[Users Service]
    Client --> Checkout[Checkout Service]
    Checkout -->|payments: payment.order| RabbitMQ[RabbitMQ]
    RabbitMQ -->|payment_queue| Payments[Payments Service]
    Payments -->|falha| DLQ[payment_queue.dlq]
```

O processamento de pagamentos valida a mensagem recebida, mas ainda nao chama um provedor de pagamentos externo. O fluxo de usuarios funciona pelo gateway: ele encaminha cadastro, login e consultas protegidas ao `users-service`, preservando o header `Authorization`.

## Recursos implementados

- Gateway com Swagger/OpenAPI em `/api`, CORS, Helmet, logs, validacao global e rate limiting.
- Proxy de cadastro, login, validacao de token e consultas de usuarios para o Users Service.
- Componentes de circuit breaker, retry, timeout, fallback e health check no gateway.
- Cadastro de usuarios com senha protegida por bcrypt e login com emissao de JWT.
- Rotas JWT protegidas para perfil, listagem de sellers ativos, busca por UUID e validacao de token.
- Swagger/OpenAPI no Users Service em `/api` e health check publico em `/health`.
- Publicacao persistente de mensagens no exchange RabbitMQ `payments`, com routing key `payment.order`.
- Consumidor de pagamentos com `ack` para mensagens validas e `nack` para falhas, encaminhando-as para a dead-letter queue `payment_queue.dlq`.
- Consulta, reprocessamento, descarte e limpeza da DLQ pelo Payments Service.
- Configuracao de TypeORM/PostgreSQL nos servicos de checkout e pagamentos.

## Rotas expostas

### API Gateway (`http://localhost:3005`)

| Metodo | Rota | Comportamento |
| --- | --- | --- |
| `POST` | `/auth/login` | Valida o payload e encaminha para `POST {USERS_SERVICE_URL}/auth/login`. |
| `POST` | `/auth/register` | Valida o payload e encaminha para `POST {USERS_SERVICE_URL}/auth/register`. |
| `GET` | `/auth/validate-token` | Valida o JWT no Users Service. Requer `Authorization: Bearer <token>`. |
| `GET` | `/users/profile` | Retorna o perfil do usuario autenticado. Requer JWT. |
| `GET` | `/users/sellers` | Lista sellers ativos. Requer JWT. |
| `GET` | `/users/:id` | Retorna um usuario por UUID. Requer JWT. |
| `GET` | `/health` | Retorna status basico do gateway. |
| `GET` | `/health/services` | Retorna o estado em cache dos servicos monitorados. |
| `GET` | `/health/services/:serviceName` | Retorna o estado em cache de um servico. |
| `GET` | `/health/ready` | Retorna o estado de readiness. |
| `GET` | `/health/live` | Retorna o estado de liveness. |

### Checkout Service (`http://localhost:3003`)

| Metodo | Rota | Comportamento |
| --- | --- | --- |
| `POST` | `/test/send-message` | Publica uma mensagem de pedido de pagamento. Aceita valores parciais e preenche os demais com dados de teste. |

### Payments Service (`http://localhost:3004`)

| Metodo | Rota | Comportamento |
| --- | --- | --- |
| `GET` | `/dlq/stats` | Retorna estatisticas de `payment_queue.dlq`. |
| `GET` | `/dlq/messages?limit=10` | Lista mensagens da DLQ sem remove-las. |
| `POST` | `/dlq/reprocess/:orderId` | Republica uma mensagem da DLQ no fluxo principal. |
| `DELETE` | `/dlq/messages/:orderId` | Descarta permanentemente uma mensagem. |
| `DELETE` | `/dlq/purge` | Remove todas as mensagens da DLQ. |

### Users Service (`http://localhost:3000`)

| Metodo | Rota | Comportamento |
| --- | --- | --- |
| `POST` | `/auth/register` | Cria um usuario com `email`, `password`, `firstName`, `lastName` e `role` (`buyer` ou `seller`). |
| `POST` | `/auth/login` | Autentica o usuario e retorna os dados publicos e um JWT. |
| `GET` | `/auth/validate-token` | Retorna `userId`, `email` e `role` para um JWT valido. Requer JWT. |
| `GET` | `/users/profile` | Retorna o perfil do usuario autenticado. Requer JWT. |
| `GET` | `/users/sellers` | Lista sellers ativos. Requer JWT. |
| `GET` | `/users/:id` | Retorna um usuario por UUID. Requer JWT. |
| `GET` | `/health` | Retorna o estado do servico. |
| `GET` | `/api` | Disponibiliza a documentacao Swagger/OpenAPI. |

## Como executar localmente

### Pre-requisitos

- Node.js 20 ou superior
- pnpm
- Docker Engine com Docker Compose v2
- PostgreSQL para iniciar `users-service`, `checkout-service` e `payments-service` com a configuracao padrao

### 1. Inicie o RabbitMQ

```bash
cd messaging-service
docker compose up -d
```

O broker AMQP fica em `amqp://admin:admin@localhost:5672` e o painel em `http://localhost:15672`.

### 2. Configure e inicie os servicos

Em terminais separados:

```bash
cd users-service
pnpm install
cp .env.sample .env
pnpm start:dev
```

```bash
cd checkout-service
pnpm install
cp .env.sample .env
pnpm start:dev
```

```bash
cd payments-service
pnpm install
cp .env.sample .env
pnpm start:dev
```

```bash
cd api-gateway
pnpm install
cp .env.sample .env
pnpm start:dev
```

Antes de iniciar os servicos que usam banco, configure no `.env` as credenciais de PostgreSQL. No `users-service`, defina um `JWT_SECRET` e mantenha o mesmo valor no `api-gateway`. Configure tambem `RABBITMQ_URL` quando necessario. O gateway usa `USERS_SERVICE_URL`, `PRODUCTS_SERVICE_URL`, `CHECKOUT_SERVICE_URL` e `PAYMENT_SERVICE_URL` para localizar servicos internos.

### 3. Teste o fluxo de usuarios pelo gateway

Registre um usuario:

```bash
curl --request POST http://localhost:3005/auth/register \
  --header 'Content-Type: application/json' \
  --data '{"email":"buyer@example.com","password":"secret123","firstName":"Buyer","lastName":"Example","role":"buyer"}'
```

Faca login e use o `token` retornado para consultar o perfil:

```bash
curl --request POST http://localhost:3005/auth/login \
  --header 'Content-Type: application/json' \
  --data '{"email":"buyer@example.com","password":"secret123"}'

curl http://localhost:3005/users/profile \
  --header 'Authorization: Bearer <token>'
```

### 4. Teste o fluxo de mensageria

```bash
curl --request POST http://localhost:3003/test/send-message \
  --header 'Content-Type: application/json' \
  --data '{"orderId":"order-123","userId":"user-123","amount":199.99,"paymentMethod":"credit_card","items":[{"productId":"product-1","quantity":2,"price":99.99}]}'
```

Uma mensagem valida e confirmada pelo Payments Service. Mensagens invalidas sao enviadas para `payment_queue.dlq`.

## Estrutura

```text
velora/
├── api-gateway/        # Entrada HTTP e integracoes entre servicos
├── users-service/      # Autenticacao e gestao de usuarios
├── checkout-service/   # Publicador de pedidos de pagamento
├── payments-service/   # Consumidor de pagamentos e administracao de DLQ
├── messaging-service/  # Docker Compose do RabbitMQ
└── README.md
```

## Qualidade

Cada servico possui scripts proprios de build, lint e testes. Exemplos:

```bash
cd api-gateway && pnpm build && pnpm check && pnpm test
cd checkout-service && pnpm build && pnpm lint && pnpm test
cd payments-service && pnpm build && pnpm lint && pnpm test
cd users-service && pnpm build && pnpm lint && pnpm test
```

## Proximos passos

- Implementar os fluxos HTTP e as regras de negocio de checkout.
- Conectar o Payments Service a um gateway de pagamento externo.
- Adicionar contratos compartilhados, testes de integracao e cobertura do fluxo completo.
- Aplicar controle de papeis nas rotas que exigirem autorizacao por funcao.
