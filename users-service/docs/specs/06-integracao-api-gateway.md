# SPEC: Integracao do Users Service com API Gateway

## Dados de Referencia

**Servico principal:** users-service  
**Porta do users-service:** 3000  
**Servico integrador:** api-gateway  
**Porta do api-gateway:** 3005  
**Status:** Pendente  
**Criado em:** 2026-08-31  
**Depende de:** [01-scaffold](./01-scaffold.md), [02-user-registration](./02-user-registration.md), [03-login-jwt](./03-login-jwt.md), [04-protecao-rotas-jwt](./04-protecao-rotas-jwt.md), [05-consulta-usuarios](./05-consulta-usuarios.md)

## 1. Objetivo

Finalizar a integracao entre o `users-service` e o `api-gateway` para que os fluxos de registro, login e consulta de usuarios funcionem ponta a ponta por meio da porta `3005`.

A integracao deve preservar os mecanismos existentes de proxy, circuit breaker, retry, timeout e autenticacao do gateway. Esta spec nao altera esses mecanismos nem introduz gerenciamento de sessao.

---

## 2. Contexto

O `users-service` ja possui:

- Registro de usuarios
- Login com emissao de JWT
- Protecao global de rotas por JWT
- Endpoints de consulta de perfil, sellers ativos e usuario por UUID

O `api-gateway` ja possui:

- Configuracao de destino para o `users-service` por `USERS_SERVICE_URL`
- Infraestrutura de proxy com circuit breaker, retry e timeout
- Guards de JWT e sessao
- Health checks e Swagger
- Infraestrutura para encaminhar requisicoes iniciadas em `/auth/*` e `/users/*` ao `users-service`

Esta spec conclui os contratos necessarios entre os dois servicos e valida o fluxo completo sem mudar o modelo de autenticacao existente.

---

## 3. Requisitos Funcionais do Users Service

### RF-US-01: Validacao de Token

Deve existir o endpoint abaixo no `users-service`:

| Propriedade | Valor |
|---|---|
| Metodo | `GET` |
| Rota | `/auth/validate-token` |
| Autenticacao | JWT obrigatorio |
| Consumidor principal | api-gateway |

O endpoint deve:

1. Exigir um JWT valido no header `Authorization` no formato Bearer.
2. Usar a identidade autenticada resultante da validacao do token.
3. Retornar exclusivamente os campos `userId`, `email` e `role`.
4. Preencher `userId` com o UUID da identidade autenticada.
5. Nunca retornar senha, hash de senha, dados de sessao ou campos adicionais do usuario.
6. Retornar `401 Unauthorized` quando o token estiver ausente, expirado, malformado ou possuir assinatura invalida.

A rota nao deve ser marcada como publica.

### RF-US-02: Health Check do Users Service

Deve existir o endpoint abaixo no `users-service`:

| Propriedade | Valor |
|---|---|
| Metodo | `GET` |
| Rota | `/health` |
| Autenticacao | Nao obrigatoria |
| Consumidor principal | health check do api-gateway |

O endpoint deve:

1. Estar explicitamente disponivel sem JWT.
2. Retornar `200 OK` com os campos `status` igual a `ok` e `service` igual a `users-service` quando o servico estiver disponivel.
3. Nao retornar informacoes sensiveis, configuracoes internas ou dados de usuarios.

### RF-US-03: Swagger/OpenAPI

O `users-service` deve disponibilizar documentacao OpenAPI automatica na rota `/api`.

A documentacao deve:

- Usar o titulo `Users Service`.
- Usar a versao `1.0`.
- Declarar suporte a autenticacao Bearer JWT.
- Documentar os endpoints de autenticacao, consultas de usuarios, validacao de token e health check.
- Identificar quais rotas exigem Bearer JWT e quais sao publicas.
- Documentar os contratos de resposta sem incluir campos sensiveis como `password`.

---

## 4. Requisitos Funcionais do API Gateway

### RF-GW-01: Configuracao do Users Service

O ambiente do `api-gateway` deve definir `USERS_SERVICE_URL` com o valor `http://localhost:3000` para o ambiente local.

O gateway deve usar essa configuracao como destino das requisicoes destinadas ao `users-service`.

### RF-GW-02: Encaminhamento de Rotas

O `api-gateway` deve encaminhar corretamente ao `users-service` as requisicoes recebidas nas rotas abaixo, preservando metodo HTTP, path, parametros, query string, corpo e status de resposta:

| Rota recebida no gateway | Destino no users-service |
|---|---|
| `POST /auth/register` | `POST /auth/register` |
| `POST /auth/login` | `POST /auth/login` |
| `GET /auth/validate-token` | `GET /auth/validate-token` |
| `GET /users/profile` | `GET /users/profile` |
| `GET /users/sellers` | `GET /users/sellers` |
| `GET /users/:id` | `GET /users/:id` |

As rotas de registro e login devem permanecer acessiveis sem token. As rotas que exigem JWT no `users-service` devem manter essa exigencia quando acessadas pelo gateway.

### RF-GW-03: Propagacao de Autorizacao

O gateway deve encaminhar ao `users-service` o header `Authorization` recebido do cliente, sem remover ou substituir o token Bearer.

Para requisicoes autenticadas, o JWT aceito pelo gateway deve permitir a validacao correspondente no `users-service`. A configuracao de seguranca dos servicos deve permanecer compativel com o token emitido pelo fluxo de login.

---

## 5. Fluxo Completo Esperado

Os fluxos abaixo devem funcionar exclusivamente pela URL base do `api-gateway` na porta `3005`.

### 5.1 Registro de Usuario

1. O cliente envia `POST /auth/register` ao gateway.
2. O gateway encaminha a requisicao ao `users-service`.
3. O `users-service` registra o usuario conforme o contrato existente.
4. O gateway devolve ao cliente a resposta do registro, sem senha ou hash.

### 5.2 Login

1. O cliente envia `POST /auth/login` ao gateway.
2. O gateway encaminha a requisicao ao `users-service`.
3. O `users-service` autentica o usuario e emite um JWT.
4. O gateway devolve o token e os dados publicos do usuario ao cliente.

### 5.3 Perfil Autenticado

1. O cliente envia `GET /users/profile` ao gateway com `Authorization: Bearer <token>`.
2. O gateway valida o token conforme sua protecao existente.
3. O gateway encaminha a requisicao, incluindo o header `Authorization`, ao `users-service`.
4. O `users-service` valida o token e consulta os dados atuais do usuario.
5. O gateway devolve o perfil publico atualizado ao cliente.

### 5.4 Sellers Ativos

1. O cliente envia `GET /users/sellers` ao gateway com `Authorization: Bearer <token>`.
2. O gateway valida e encaminha a requisicao autenticada ao `users-service`.
3. O `users-service` retorna somente sellers com status `active`.
4. O gateway devolve a lista sem expor senhas ou hashes.

### 5.5 Validacao Interna de Token

1. O `api-gateway` envia `GET /auth/validate-token` ao `users-service` com o JWT recebido do cliente.
2. O `users-service` valida o JWT por sua protecao existente.
3. Quando valido, retorna somente `userId`, `email` e `role`.
4. Quando invalido, retorna `401 Unauthorized`.

---

## 6. Respostas e Seguranca

### 6.1 Respostas de Sucesso

- O registro e login devem manter seus contratos ja definidos.
- O perfil, a consulta por UUID e a listagem de sellers devem manter somente os campos publicos de usuario.
- A validacao de token deve retornar somente `userId`, `email` e `role`.
- O health check deve retornar somente `{ "status": "ok", "service": "users-service" }`.

### 6.2 Respostas de Erro

- Rotas protegidas sem token ou com token invalido devem retornar `401 Unauthorized`.
- A consulta de usuario por UUID inexistente deve manter `404 Not Found`.
- Erros originados no `users-service` devem ser devolvidos pelo gateway sem alterar o significado do status HTTP.

### 6.3 Dados Sensiveis

Nenhum endpoint exposto diretamente pelo `users-service` ou por meio do gateway pode retornar:

- `password`
- Hash de senha
- Segredos JWT
- Dados de sessao
- Configuracoes internas dos servicos

---

## 7. Criterios de Aceite

### CA-01: Contratos do Users Service

- [ ] `GET /auth/validate-token` com JWT valido retorna `200` e somente `userId`, `email` e `role`.
- [ ] `GET /auth/validate-token` sem JWT ou com JWT invalido retorna `401`.
- [ ] `GET /health` funciona sem JWT e retorna exatamente o contrato definido nesta spec.
- [ ] A documentacao esta acessivel em `http://localhost:3000/api` com titulo, versao e Bearer Auth definidos.
- [ ] A documentacao nao apresenta senha ou hash como campo de resposta.

### CA-02: Integracao do Gateway

- [ ] `USERS_SERVICE_URL` aponta para `http://localhost:3000` no ambiente local do gateway.
- [ ] O gateway encaminha corretamente `POST /auth/register` e `POST /auth/login`.
- [ ] O gateway encaminha corretamente `GET /users/profile`, `GET /users/sellers` e `GET /users/:id`.
- [ ] O gateway encaminha corretamente `GET /auth/validate-token`.
- [ ] O header `Authorization` chega ao `users-service` nas requisicoes autenticadas.
- [ ] O gateway e o `users-service` aceitam o JWT emitido no fluxo de login.

### CA-03: Fluxo E2E via Gateway

- [ ] E possivel registrar um usuario por `POST http://localhost:3005/auth/register` usando curl ou Postman.
- [ ] E possivel obter um JWT por `POST http://localhost:3005/auth/login` usando curl ou Postman.
- [ ] O JWT retornado no login permite consultar `GET http://localhost:3005/users/profile`.
- [ ] O JWT retornado no login permite consultar `GET http://localhost:3005/users/sellers`.
- [ ] O fluxo nao retorna `password` ou hash em nenhuma resposta.
- [ ] Uma requisicao sem JWT para rotas protegidas retorna `401` ao cliente do gateway.

### CA-04: Testes Automatizados

- [ ] Existem testes do `users-service` para validacao de token, health check e documentacao Swagger.
- [ ] Existem testes de integracao que verificam o encaminhamento das rotas do users-service pelo gateway.
- [ ] Existem testes de integracao que confirmam a propagacao do header `Authorization`.
- [ ] Existem testes E2E que cobrem registro, login, perfil e sellers por meio da porta `3005`.
- [ ] Os testes confirmam que dados sensiveis nao sao expostos.

---

## 8. Fora de Escopo

- Alterar ou substituir o mecanismo de proxy existente no `api-gateway`
- Alterar circuit breaker, retry ou timeout do gateway
- Alterar os guards existentes do gateway
- Implementar gerenciamento de sessao
- Criar refresh token, logout, revogacao de JWT ou novo mecanismo de autenticacao
- Alterar regras de negocio de registro, login ou consulta de usuarios ja existentes
- Integrar outros microservicos alem do `users-service`
- Expor a rota interna de validacao de token como rota publica

---

## 9. Commits e Verificacao

Cada grupo funcional implementado deve gerar um commit granular, com o lint aprovado antes do commit.

Sequencia sugerida:

1. Adicionar no `users-service` a validacao de token, health check e documentacao Swagger, com testes correspondentes.
2. Finalizar a configuracao e o encaminhamento das rotas do `users-service` no `api-gateway`, com testes de integracao.
3. Adicionar os testes E2E do fluxo completo pela porta `3005` e a verificacao manual por curl ou Postman.

Antes de cada commit, executar o lint do servico alterado. Ao final, executar os testes, testes E2E e builds aplicaveis aos dois servicos.

---

## 10. Resultado Esperado

Ao concluir esta spec, clientes poderao registrar usuarios, efetuar login e consultar perfil ou sellers ativos exclusivamente pelo `api-gateway`. O gateway encaminhara as requisicoes ao `users-service` preservando a autenticacao JWT, e o health check e a documentacao do `users-service` estarao disponiveis para a operacao e integracao do ecossistema.
