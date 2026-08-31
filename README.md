# Velora

Ecossistema de marketplace em desenvolvimento, composto por servicos NestJS e mensageria RabbitMQ.

## Estado atual

O repositorio contem cinco componentes locais:

| Componente | Porta padrao | Estado atual |
| --- | --- | --- |
| `api-gateway` | `3005` | Gateway HTTP com Swagger, autenticacao por proxy e verificacoes de saude. |
| `users-service` | `3000` | Estrutura inicial NestJS; expoe somente `GET /`. |
| `checkout-service` | `3003` | Publica pedidos de pagamento no RabbitMQ e expoe uma rota de teste. |
| `payments-service` | `3004` | Consome pedidos de pagamento, envia falhas para DLQ e expoe operacoes de administracao da DLQ. |
| `messaging-service` | `5672` / `15672` | RabbitMQ local via Docker Compose. |

O fluxo de pagamento atual e orientado a eventos:

```mermaid
flowchart LR
    Client[Cliente] --> Gateway[API Gateway]
    Gateway --> Users[Users Service]
    Client --> Checkout[Checkout Service]
    Checkout -->|payments: payment.order| RabbitMQ[RabbitMQ]
    RabbitMQ -->|payment_queue| Payments[Payments Service]
    Payments -->|falha| DLQ[payment_queue.dlq]
```

O processamento de pagamentos valida a mensagem recebida, mas ainda nao chama um provedor de pagamentos externo. O `users-service` tambem ainda nao implementa login ou cadastro, portanto as rotas de autenticacao do gateway dependem de uma implementacao futura nesse servico.

## Recursos implementados

- Gateway com Swagger/OpenAPI em `/api`, CORS, Helmet, logs, validacao global e rate limiting.
- Proxy de login e cadastro para o Users Service, com propagacao de `X-user-id`, `X-user-role` e `X-user-email`.
- Componentes de circuit breaker, retry, timeout, fallback e health check no gateway.
- Publicacao persistente de mensagens no exchange RabbitMQ `payments`, com routing key `payment.order`.
- Consumidor de pagamentos com `ack` para mensagens validas e `nack` para falhas, encaminhando-as para a dead-letter queue `payment_queue.dlq`.
- Consulta, reprocessamento, descarte e limpeza da DLQ pelo Payments Service.
- Configuracao de TypeORM/PostgreSQL nos servicos de checkout e pagamentos.

## Rotas expostas

### API Gateway (`http://localhost:3005`)

| Metodo | Rota | Comportamento |
| --- | --- | --- |
| `POST` | `/auth/login` | Valida o payload e encaminha para `POST {USERS_SERVICE_URL}/login`. |
| `POST` | `/auth/register` | Valida o payload e encaminha para `POST {USERS_SERVICE_URL}/auth/register`. |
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
| `GET` | `/` | Retorna `Hello World!`. |

## Como executar localmente

### Pre-requisitos

- Node.js 20 ou superior
- pnpm
- Docker Engine com Docker Compose v2
- PostgreSQL para iniciar `checkout-service` e `payments-service` com a configuracao padrao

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

Antes de iniciar checkout e pagamentos, configure no `.env` as credenciais de PostgreSQL e, se necessario, `RABBITMQ_URL`. O gateway usa `USERS_SERVICE_URL`, `PRODUCTS_SERVICE_URL`, `CHECKOUT_SERVICE_URL` e `PAYMENT_SERVICE_URL` para localizar servicos internos.

### 3. Teste o fluxo de mensageria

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
├── users-service/      # Estrutura inicial do servico de usuarios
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
cd users-service && pnpm build && pnpm check:ci && pnpm test
```

## Proximos passos

- Implementar os fluxos HTTP e as regras de negocio de usuarios e checkout.
- Conectar o Payments Service a um gateway de pagamento externo.
- Adicionar contratos compartilhados, testes de integracao e cobertura do fluxo completo.
- Aplicar os guardas JWT, sessao e papeis nas rotas que exigirem autenticacao.
