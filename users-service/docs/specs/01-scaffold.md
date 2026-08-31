# SPEC: Scaffold do users-service

## Dados de Referencia

**Serviço:** users-service  
**Porta:** 3000  
**Status:** Pendente  
**Criado em:** 2026-08-31  
**Depende de:** Nenhuma

## Objetivo

Estabelecer a estrutura inicial do `users-service` do marketplace Velora. O serviço será responsável pela persistência de usuários, mas esta etapa não implementa endpoints, autenticação, autorização nem regras de negócio.

## Escopo Funcional

- O serviço deve ser um projeto NestJS independente, gerenciado com pnpm.
- O serviço deve incluir as dependências de integração com TypeORM e PostgreSQL, leitura de configurações de ambiente e validação de dados: `@nestjs/typeorm`, `typeorm`, `pg`, `@nestjs/config` e `class-validator`.
- A aplicação deve carregar suas configurações a partir de variáveis de ambiente.
- A aplicação deve iniciar na porta definida por `PORT`; para desenvolvimento local, a porta padrão deve ser `3000`.
- A aplicação deve configurar conexão com PostgreSQL por meio das variáveis de ambiente de banco de dados definidas nesta SPEC.
- A aplicação deve habilitar um `ValidationPipe` global com remoção de propriedades não permitidas, rejeição de propriedades não permitidas e transformação de valores para os tipos esperados.
- Deve existir um módulo de usuários responsável por registrar a entidade `User` no contexto do TypeORM.
- O módulo de usuários não deve expor controllers, rotas HTTP, DTOs de entrada, autenticação, autorização ou regras de negócio nesta etapa.
- A rota padrão criada pelo NestJS não deve permanecer no serviço, pois não haverá endpoints no scaffold.

## Banco de Dados Local

- O projeto deve conter um Docker Compose para executar PostgreSQL 15.
- O container do banco deve publicar a porta local `5433` para a porta interna padrão do PostgreSQL.
- O banco de dados criado para o serviço deve se chamar `users_db`.
- O banco deve usar volume nomeado para persistir os dados entre recriações do container.
- A configuração do container deve usar as mesmas variáveis de ambiente de credenciais empregadas pela aplicação.

## Variáveis de Ambiente

O projeto deve fornecer um arquivo de exemplo de ambiente contendo exclusivamente as variáveis necessárias para este scaffold.

| Variável | Finalidade | Valor local esperado |
| --- | --- | --- |
| `PORT` | Porta HTTP do serviço | `3000` |
| `DB_HOST` | Host do PostgreSQL | `localhost` |
| `DB_PORT` | Porta exposta do PostgreSQL | `5433` |
| `DB_USERNAME` | Usuário do PostgreSQL | Definido para desenvolvimento local |
| `DB_PASSWORD` | Senha do PostgreSQL | Definida para desenvolvimento local |
| `DB_DATABASE` | Nome do banco de dados | `users_db` |

## Estrutura de Dados

### Entidade `User`

| Campo | Tipo | Regras |
| --- | --- | --- |
| `id` | UUID | Chave primária gerada automaticamente. |
| `email` | string | Obrigatório e único no banco de dados. |
| `password` | string | Obrigatório; armazena somente o hash da senha. |
| `firstName` | string | Obrigatório. |
| `lastName` | string | Obrigatório. |
| `role` | enum | Obrigatório; valores permitidos: `seller` e `buyer`. |
| `status` | enum | Obrigatório; valores permitidos: `active` e `inactive`; valor padrão: `active`. |
| `createdAt` | timestamp | Preenchido automaticamente na criação. |
| `updatedAt` | timestamp | Preenchido automaticamente na criação e atualizado a cada alteração. |

Não devem ser adicionados campos além dos definidos nesta tabela.

## Estrutura Esperada

- `users-service/src/main.ts`: inicialização da aplicação e configuração global de validação.
- `users-service/src/app.module.ts`: composição dos módulos globais de configuração, banco de dados e usuários.
- `users-service/src/config/`: definição da configuração de conexão com PostgreSQL.
- `users-service/src/domain/users/`: módulo de usuários.
- `users-service/src/domain/users/entities/`: entidade `User` e os enums necessários.
- `users-service/docker-compose.yml`: banco PostgreSQL local do serviço.
- `users-service/.env.sample`: variáveis de ambiente necessárias para desenvolvimento local.
- `users-service/docs/specs/scaffold.md`: esta SPEC.

## Fora de Escopo

- Endpoints HTTP e controllers.
- Cadastro, login, logout, recuperação ou alteração de senha.
- Hashing de senha como fluxo de negócio.
- Autenticação, JWT, sessões, guards e autorização por papel.
- Integração com API Gateway, RabbitMQ ou outros microserviços.
- Migrations, seeders, testes de negócio e documentação de API.

## Critérios de Aceite

- Existe o diretório `users-service` como projeto NestJS independente com gerenciamento por pnpm.
- As dependências `@nestjs/typeorm`, `typeorm`, `pg`, `@nestjs/config` e `class-validator` estão declaradas no projeto.
- O projeto contém `docker-compose.yml` com PostgreSQL 15, banco `users_db`, porta local `5433` e volume persistente.
- O arquivo `.env.sample` contém `PORT`, `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD` e `DB_DATABASE`, com `PORT=3000`, `DB_PORT=5433` e `DB_DATABASE=users_db` para uso local.
- A aplicação utiliza as variáveis de ambiente para determinar porta e parâmetros de conexão com o banco.
- A inicialização da aplicação habilita `ValidationPipe` global com whitelist, rejeição de propriedades não permitidas e transformação habilitadas.
- Existe um módulo de usuários sem controllers e sem rotas HTTP expostas.
- A entidade `User` possui exatamente os nove campos definidos nesta SPEC, com unicidade de `email`, geração automática de UUID e timestamps automáticos.
- Os valores aceitos por `role` são somente `seller` e `buyer`.
- Os valores aceitos por `status` são somente `active` e `inactive`, com `active` como padrão.
- Não há funcionalidades de autenticação, autorização ou regras de negócio implementadas no scaffold.
