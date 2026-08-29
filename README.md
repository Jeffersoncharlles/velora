# Velora

> API Gateway do ecossistema de marketplace Velora, construído em NestJS e preparado para integrar servicos independentes.

## Estado do repositório

Este repositório contem atualmente apenas o [`api-gateway`](./api-gateway). O gateway ja disponibiliza endpoints de disponibilidade e autenticacao, documentacao OpenAPI e uma camada de comunicacao HTTP para os servicos internos.

Os servicos de usuarios, produtos, checkout e pagamentos, assim como o RabbitMQ, fazem parte da arquitetura prevista, mas nao estao implementados neste repositorio. Para que login, cadastro e verificacoes de saude remotas funcionem, seus respectivos servicos precisam estar acessiveis nos enderecos configurados.

## Arquitetura

```mermaid
flowchart TB
    Client[Cliente ou aplicacao] --> Gateway[API Gateway :3005]
    Gateway --> Users[Users Service]
    Gateway -. preparado para integracao .-> Products[Products Service]
    Gateway -. preparado para integracao .-> Checkout[Checkout Service]
    Gateway -. preparado para integracao .-> Payments[Payments Service]

    Checkout -. arquitetura planejada .-> Broker[RabbitMQ]
    Payments -. arquitetura planejada .-> Broker
```

| Componente | Estado | Responsabilidade |
| --- | --- | --- |
| API Gateway | Implementado | Entrada HTTP, autenticacao, documentacao, politicas de borda e integracao HTTP. |
| Users Service | Externo | Recebe login, cadastro e validacao de sessao. |
| Products Service | Externo | Catalogo e produtos. |
| Checkout Service | Planejado | Carrinho e criacao de pedidos. |
| Payments Service | Planejado | Processamento de pagamentos. |
| RabbitMQ | Planejado | Comunicacao assincrona orientada a eventos. |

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

## Tecnologias

- Node.js 20+
- TypeScript e NestJS 11
- pnpm
- Passport e JWT
- Swagger / OpenAPI
- Axios via `@nestjs/axios` e RxJS
- Zod, `class-validator` e `class-transformer`
- Helmet, CORS e `@nestjs/throttler`
- Jest e Biome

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
- Um Users Service acessivel, caso queira testar `/auth/login` ou `/auth/register`

### Instalacao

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

Na varredura de agosto de 2026, `pnpm check` reportou 41 erros de estilo/importacao. `pnpm build` foi concluido com sucesso. Os testes unitarios falham por caminhos de guardas inexistentes e mocks ausentes para dependencias de autenticacao; o teste e2e falha porque o alias `@/` nao esta configurado no Jest e2e.

## Estrutura

```text
velora/
├── README.md
└── api-gateway/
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
```

## Proximos passos arquiteturais

- Implementar os servicos de dominio em repositorios ou pacotes independentes.
- Expor rotas de proxy para catalogo, checkout e pagamentos conforme seus contratos forem definidos.
- Formalizar contratos de eventos e integrar RabbitMQ para fluxos assincronos.
- Aplicar os guardas JWT, sessao e papeis nas rotas que exigirem autenticacao.
- Corrigir os diagnosticos do Biome e ampliar os testes de comportamento e integracao.

---

Feito para o ecossistema de marketplace Velora.
