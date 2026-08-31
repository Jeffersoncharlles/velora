# SPEC: Consulta de Usuarios

## Dados de Referencia

**Servico:** users-service  
**Porta:** 3000  
**Status:** Pendente  
**Criado em:** 2026-08-31  
**Depende de:** [01-scaffold](./01-scaffold.md), [02-user-registration](./02-user-registration.md), [03-login-jwt](./03-login-jwt.md), [04-protecao-rotas-jwt](./04-protecao-rotas-jwt.md)

## 1. Objetivo

Implementar os endpoints essenciais de consulta de usuarios no `users-service` para que o marketplace possa obter o perfil autenticado, listar vendedores ativos e consultar um usuario por UUID.

Todos os endpoints desta spec devem permanecer protegidos pelo `JwtAuthGuard` global. Nenhuma rota criada nesta spec deve usar `@Public()`.

---

## 2. Contexto

O `users-service` ja possui:

- NestJS e PostgreSQL configurados
- Entidade `User` com os campos `id`, `email`, `password`, `firstName`, `lastName`, `role`, `status`, `createdAt` e `updatedAt`
- Registro de usuarios e login com geracao de JWT
- `JwtAuthGuard` global e decorator `@Public()`
- Identidade autenticada disponivel em `req.user`, com `id`, `email` e `role`
- `UsersModule` registrado, sem controller ou service de consulta

Esta spec cria apenas consultas necessarias para o marketplace. Nao inclui alteracao de dados de usuario, administracao de usuarios ou listagens avancadas.

---

## 3. Requisitos Funcionais

### RF-01: UsersService

Deve existir um `UsersService` responsavel pelas consultas de usuario desta spec.

O servico deve oferecer operacoes para:

- Consultar um usuario pelo seu UUID
- Consultar o perfil do usuario autenticado pelo UUID presente no token
- Listar usuarios cujo `role` seja `seller` e cujo `status` seja `active`

As consultas devem obter os dados atuais no banco de dados. A identidade contida no JWT deve ser usada para identificar o perfil autenticado, mas nao deve substituir a leitura atualizada do usuario no banco.

### RF-02: UsersController e Modulo

Deve existir um `UsersController` com prefixo `/users` e o `UsersModule` deve registrar o controller e o service de consulta.

Os tres endpoints definidos nesta spec devem ser protegidos automaticamente pelo guard JWT global. O controller nao deve aplicar `@Public()` em nenhuma de suas rotas.

### RF-03: Perfil do Usuario Autenticado

Deve existir o endpoint abaixo:

| Propriedade | Valor |
|---|---|
| Metodo | `GET` |
| Rota | `/users/profile` |
| Autenticacao | JWT obrigatorio |
| Fonte de identificacao | `req.user.id` |

O endpoint deve:

1. Obter o UUID do usuario autenticado de `req.user.id`
2. Buscar o usuario correspondente no banco de dados
3. Retornar os dados completos e atualizados desse usuario, sem o campo `password`

O endpoint nao deve aceitar UUID por parametro ou query string para definir qual perfil sera retornado.

### RF-04: Listagem de Vendedores Ativos

Deve existir o endpoint abaixo:

| Propriedade | Valor |
|---|---|
| Metodo | `GET` |
| Rota | `/users/sellers` |
| Autenticacao | JWT obrigatorio |

O endpoint deve:

- Retornar todos os usuarios cujo `role` seja `seller` e cujo `status` seja `active`
- Retornar uma lista vazia quando nao houver vendedores ativos
- Ser disponibilizado para consumo pelo frontend e pelo `products-service`
- Nunca retornar usuarios com outro papel ou status diferente de `active`
- Nunca retornar o campo `password`

Esta spec nao inclui filtros adicionais, ordenacao configuravel, paginação ou busca textual.

### RF-05: Consulta de Usuario por UUID

Deve existir o endpoint abaixo:

| Propriedade | Valor |
|---|---|
| Metodo | `GET` |
| Rota | `/users/:id` |
| Parametro | `id` (UUID) |
| Autenticacao | JWT obrigatorio |

O endpoint deve:

1. Receber o UUID do usuario no parametro `id`
2. Buscar o usuario no banco de dados
3. Retornar os dados completos do usuario, sem o campo `password`, quando encontrado
4. Retornar `404 Not Found` quando nao existir usuario com o UUID informado

### RF-06: Ordem das Rotas

As rotas estaticas do controller devem ser declaradas antes da rota dinamica `/:id`, nesta ordem:

1. `/users/profile`
2. `/users/sellers`
3. `/users/:id`

Essa ordem e obrigatoria para que `profile` e `sellers` nao sejam interpretadas como valores do parametro `id`.

### RF-07: Contrato de Resposta e Dados Sensiveis

Toda resposta de usuario desta spec deve conter somente os campos publicos abaixo:

| Campo | Tipo |
|---|---|
| id | string (UUID) |
| email | string |
| firstName | string |
| lastName | string |
| role | string |
| status | string |
| createdAt | data/hora |
| updatedAt | data/hora |

O campo `password`, incluindo seu hash, nao pode estar presente em respostas de perfil, listagem de sellers ou consulta por UUID.

---

## 4. Fluxos Esperados

### 4.1 Perfil Autenticado

1. A requisicao autenticada chega em `GET /users/profile`.
2. O `JwtAuthGuard` valida o token e disponibiliza `req.user`.
3. O controller usa `req.user.id` para consultar o banco.
4. O usuario atual e retornado sem `password`.

### 4.2 Listagem de Sellers

1. A requisicao autenticada chega em `GET /users/sellers`.
2. O `JwtAuthGuard` valida o token.
3. O controller consulta somente usuarios com `role=seller` e `status=active`.
4. A lista resultante e retornada sem `password`.

### 4.3 Consulta por UUID

1. A requisicao autenticada chega em `GET /users/:id`.
2. O `JwtAuthGuard` valida o token.
3. O controller consulta o UUID informado.
4. Quando encontrado, o usuario e retornado sem `password`.
5. Quando inexistente, a requisicao retorna `404`.

---

## 5. Respostas Esperadas

### 5.1 Sucesso - 200 OK

`GET /users/profile` e `GET /users/:id` devem retornar um unico usuario com os campos publicos definidos em RF-07.

`GET /users/sellers` deve retornar uma lista de usuarios com os campos publicos definidos em RF-07, ou uma lista vazia quando nao houver sellers ativos.

### 5.2 Nao Autenticado - 401 Unauthorized

Os tres endpoints devem retornar `401 Unauthorized` quando o token estiver ausente, expirado, malformado ou possuir assinatura invalida. Esse comportamento e fornecido pelo `JwtAuthGuard` global.

### 5.3 Usuario Nao Encontrado - 404 Not Found

Somente `GET /users/:id` deve retornar `404 Not Found` quando nao existir usuario com o UUID informado.

---

## 6. Criterios de Aceite

### CA-01: Estrutura do Modulo

- [ ] Existe `UsersService` com as operacoes de consulta exigidas
- [ ] Existe `UsersController` com prefixo `/users`
- [ ] O `UsersModule` registra o service e o controller
- [ ] Nenhuma dependencia adicional e necessaria para implementar esta spec

### CA-02: Perfil Autenticado

- [ ] `GET /users/profile` com token valido retorna `200`
- [ ] A resposta corresponde ao usuario cujo UUID esta em `req.user.id`
- [ ] A resposta traz os dados atuais do banco de dados
- [ ] A resposta nao contem `password`
- [ ] A rota sem token retorna `401`

### CA-03: Sellers Ativos

- [ ] `GET /users/sellers` com token valido retorna `200`
- [ ] A resposta inclui apenas usuarios com `role=seller` e `status=active`
- [ ] Usuarios `buyer` nao sao retornados
- [ ] Sellers `inactive` nao sao retornados
- [ ] Quando nao ha sellers ativos, a resposta e uma lista vazia com `200`
- [ ] Nenhum item da lista contem `password`
- [ ] A rota sem token retorna `401`

### CA-04: Consulta por UUID

- [ ] `GET /users/:id` com UUID existente e token valido retorna `200`
- [ ] A resposta contem os campos publicos do usuario consultado e nao contem `password`
- [ ] `GET /users/:id` com UUID inexistente retorna `404`
- [ ] A rota sem token retorna `401`

### CA-05: Ordem e Protecao das Rotas

- [ ] `/users/profile` e `/users/sellers` sao resolvidas como rotas estaticas, e nao como `:id`
- [ ] As tres rotas sao protegidas pelo `JwtAuthGuard` global
- [ ] Nenhuma das tres rotas e marcada com `@Public()`

### CA-06: Testes Automatizados

- [ ] Existem testes unitarios para o `UsersService` cobrindo consulta por UUID, perfil autenticado, sellers ativos e usuario inexistente
- [ ] Existem testes de integracao para os tres endpoints com token valido
- [ ] Existem testes de integracao para `401` sem token em cada endpoint
- [ ] Existem testes de integracao para `404` em `GET /users/:id` com UUID inexistente
- [ ] Os testes confirmam a ausencia de `password` em todas as respostas
- [ ] `pnpm test` e `pnpm test:e2e` executam sem falhas

---

## 7. Fora de Escopo

- Criacao, atualizacao ou exclusao de usuarios
- Alteracao de senha
- Paginacao, filtros, ordenacao configuravel ou busca textual
- Listagem geral de usuarios
- `RoleGuard` ou restricao de acesso por papel
- Tornar alguma rota de consulta publica
- Novo mecanismo de autenticacao, sessao, refresh token ou revogacao de JWT
- Integracao de rede com outros microservicos

---

## 8. Commits e Verificacao

Cada grupo funcional implementado deve gerar um commit granular. O lint deve ser executado e aprovado antes de cada commit.

Sequencia sugerida:

1. Criar `UsersService` com as operacoes de consulta e adicionar testes unitarios correspondentes.
2. Criar `UsersController`, registrar controller e service no `UsersModule`, e implementar os tres endpoints na ordem exigida.
3. Adicionar testes de integracao para autenticacao, respostas de sucesso, ausencia de `password` e `404`.

Antes de cada commit, executar o lint do projeto. Ao final, executar `pnpm test`, `pnpm test:e2e` e o build do servico.

---

## 9. Resultado Esperado

Ao concluir esta spec, o marketplace podera consultar o perfil do usuario autenticado, descobrir sellers ativos e recuperar dados publicos de um usuario por UUID. Todas essas consultas serao protegidas por JWT e nunca exporao senhas ou hashes de senha.
