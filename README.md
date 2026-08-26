# Velora

> Marketplace modular construído com uma arquitetura de microserviços, tendo o **API Gateway** como ponto de entrada único para clientes.

## Visão geral

O Velora centraliza autenticação, catálogo, checkout e pagamentos em serviços independentes. O `api-gateway` recebe as requisições externas, aplica políticas transversais — como CORS, segurança, validação, logs e limitação de requisições — e encaminha cada chamada ao serviço responsável.

```mermaid
flowchart TB
    Client[Cliente / Aplicação] --> Gateway[API Gateway :3005]
    Gateway --> Users[Users Service :3000]
    Gateway --> Products[Products Service :3001]
    Gateway --> Checkout[Checkout Service :3003]
    Gateway --> Payments[Payments Service :3004]

    Checkout -. eventos .-> Broker[RabbitMQ]
    Payments -. eventos .-> Broker
```

## Arquitetura

| Componente | Responsabilidade | Porta padrão |
| --- | --- | ---: |
| API Gateway | Ponto de entrada, autenticação e encaminhamento de requisições | `3005` |
| Users Service | Usuários, credenciais e sessões | `3000` |
| Products Service | Catálogo e produtos | `3001` |
| Checkout Service | Carrinho e fechamento de pedidos | `3003` |
| Payments Service | Processamento de pagamentos | `3004` |
| RabbitMQ | Comunicação assíncrona orientada a eventos | — |

### Princípios do projeto

- **API Gateway Pattern** para concentrar preocupações de borda.
- **Database per Service**, preservando a autonomia de cada domínio.
- **Arquitetura orientada a eventos** com RabbitMQ quando operações precisam ser assíncronas.
- **Saga por coreografia** para coordenar fluxos distribuídos, como checkout e pagamento.
- Configuração por variáveis de ambiente, logs estruturados e rastreabilidade entre serviços.

## Implementado atualmente

O repositório contém, neste momento, o serviço [`api-gateway`](./api-gateway), desenvolvido em NestJS. Ele oferece:

- documentação OpenAPI/Swagger;
- autenticação e validação de token JWT/sessão;
- proxy HTTP para serviços internos, incluindo contexto do usuário nos cabeçalhos;
- `Helmet`, CORS configurável, validação global de payloads e rate limiting;
- middleware de logs.

Os demais serviços apresentados no diagrama representam a arquitetura-alvo e são configurados como dependências externas do gateway.

## Tecnologias

- Node.js e TypeScript
- NestJS
- pnpm
- JWT e Passport
- Swagger / OpenAPI
- Zod e `class-validator`
- Helmet, CORS e `@nestjs/throttler`
- Jest e Biome

## Como executar o API Gateway

### Pré-requisitos

- Node.js 20 ou superior
- pnpm
- Os serviços dependentes em execução, caso queira testar login, cadastro ou proxies reais

### Instalação

```bash
cd api-gateway
pnpm install
cp .env.sample .env
```

Atualize o arquivo `.env` com os endereços dos serviços do seu ambiente:

```env
PORT="3005"
JWT_SECRET="uma_chave_segura"
USERS_SERVICE_URL="http://localhost:3000"
PRODUCTS_SERVICE_URL="http://localhost:3001"
CHECKOUT_SERVICE_URL="http://localhost:3003"
PAYMENT_SERVICE_URL="http://localhost:3004"
CORS_ORIGIN="*"
```

Inicie em modo de desenvolvimento:

```bash
pnpm start:dev
```

O gateway ficará disponível em `http://localhost:3005` e a documentação interativa em `http://localhost:3005/api`.

## Rotas disponíveis

As rotas abaixo são expostas hoje pelo gateway:

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/` | Resposta básica de disponibilidade do gateway. |
| `GET` | `/health` | Consulta o estado do gateway e dos serviços configurados. |
| `POST` | `/auth/login` | Encaminha o login ao serviço de usuários. |
| `POST` | `/auth/register` | Encaminha o cadastro ao serviço de usuários. |

Exemplo de login:

```bash
curl --request POST http://localhost:3005/auth/login \
  --header 'Content-Type: application/json' \
  --data '{"email":"voce@exemplo.com","password":"sua-senha"}'
```

## Qualidade e testes

No diretório `api-gateway`, execute:

```bash
pnpm check      # lint e formatação com Biome
pnpm test       # testes unitários
pnpm test:e2e   # testes de integração ponta a ponta
pnpm build      # compilação de produção
```

## Estrutura atual

```text
velora/
└── api-gateway/
    ├── src/
    │   ├── auth/          # login, cadastro e guards
    │   ├── config/        # variáveis e destinos dos serviços
    │   ├── guards/        # rate limiting
    │   ├── middleware/    # logs de requisição
    │   └── proxy/         # cliente HTTP para microserviços
    ├── test/
    └── .env.sample
```

## Próximos serviços

O desenho do Velora prevê a evolução independente dos serviços de usuários, produtos, checkout e pagamentos, além da mensageria com RabbitMQ. Cada serviço deve possuir contrato de API, testes, observabilidade e persistência próprios, mantendo o gateway como a camada pública de acesso.

---

Feito para o ecossistema de marketplace **Velora**.
