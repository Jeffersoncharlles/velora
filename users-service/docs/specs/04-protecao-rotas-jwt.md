# SPEC: Protecao de Rotas com JWT

## Dados de Referencia

**Servico:** users-service  
**Porta:** 3000  
**Status:** Pendente  
**Criado em:** 2026-08-31  
**Depende de:** [01-scaffold](./01-scaffold.md), [02-user-registration](./02-user-registration.md),[03-login-jwt](./03-login-jwt.md)

## 1. Objetivo

Proteger automaticamente as rotas do `users-service` com autenticacao JWT. Uma requisicao so podera acessar uma rota protegida quando apresentar um token JWT valido. As rotas de cadastro e login permanecerao publicas para permitir a criacao de contas e a obtencao do token.

Esta spec define autenticacao, identificacao do usuario autenticado e classificacao de rotas publicas. Ela nao cria endpoints novos nem define autorizacao por papel.

---

## 2. Contexto

O `users-service` ja possui:

- NestJS e PostgreSQL configurados
- Entidade `User`
- `POST /auth/register` e `POST /auth/login`
- Geracao de JWT no login com os campos `sub`, `email` e `role`
- `JwtModule` configurado com `JWT_SECRET` por ambiente e expiracao de 24 horas
- Dependencias de Passport e JWT instaladas

O token emitido no login e a fonte de identidade desta spec. A validacao nao deve introduzir sessao, refresh token ou consulta adicional ao banco para revalidar o usuario.

---

## 3. Requisitos Funcionais

### RF-01: Estrategia JWT

Deve existir uma estrategia de autenticacao JWT integrada ao Passport com os seguintes comportamentos:

- Extrair o token exclusivamente do header `Authorization` no formato `Bearer <token>`
- Validar automaticamente a assinatura do token usando o mesmo segredo configurado para emissao de JWT
- Rejeitar tokens expirados
- Rejeitar tokens malformados ou cuja assinatura nao possa ser validada
- Usar o payload validado para identificar o usuario autenticado
- Disponibilizar em `req.user` um objeto contendo `id`, `email` e `role`
- Mapear o campo `sub` do payload JWT para o campo `id` do objeto disponibilizado em `req.user`

O objeto de `req.user` nao deve conter senha, hash de senha ou outros dados alem de `id`, `email` e `role`.

### RF-02: Guard Global de Autenticacao

Deve existir um guard de autenticacao JWT baseado no mecanismo de guard do Passport com os seguintes comportamentos:

- Ser registrado globalmente no `users-service`
- Proteger automaticamente todas as rotas que nao forem explicitamente declaradas publicas
- Antes de exigir autenticacao, verificar se a rota ou seu controller possui o metadata `isPublic`
- Permitir acesso sem token quando o metadata `isPublic` estiver presente e tiver valor verdadeiro
- Exigir um JWT valido nas demais rotas
- Encaminhar para o controller apenas requisicoes autenticadas e com `req.user` preenchido conforme RF-01

O registro global deve tornar a protecao padrao do servico. Novas rotas nao devem precisar declarar manualmente um guard para exigir JWT.

### RF-03: Decorator de Rota Publica

Deve existir um decorator `@Public()` para marcar rotas ou controllers que nao exigem autenticacao.

O decorator deve:

- Registrar o metadata `isPublic` reconhecido pelo guard global
- Permitir que uma rota marcada seja acessada sem header `Authorization`
- Ter precedencia sobre a exigencia padrao do guard global

### RF-04: Rotas Publicas Existentes

As seguintes rotas devem ser marcadas com `@Public()`:

| Metodo | Rota | Motivo |
|--------|------|--------|
| POST | `/auth/register` | Permitir criacao de conta sem token |
| POST | `/auth/login` | Permitir obtencao do token sem token previo |

Nenhuma outra rota deve ser marcada como publica nesta spec.

### RF-05: Contrato de Identidade Autenticada

Para toda rota protegida que receba token valido, o controller deve poder obter a identidade autenticada em `req.user` com este contrato:

| Campo | Tipo | Origem |
|-------|------|--------|
| id | string | Campo `sub` do payload JWT |
| email | string | Campo `email` do payload JWT |
| role | string | Campo `role` do payload JWT |

O contrato deve refletir exclusivamente os dados presentes no token validado. Esta spec nao altera dados do usuario, nao consulta seu status e nao aplica regras de permissao por `role`.

---

## 4. Fluxo Esperado da Requisicao

1. A requisicao chega ao `users-service`.
2. O guard global verifica se a rota ou controller esta marcado como `isPublic`.
3. Se a rota for publica, a requisicao segue para o controller sem exigir token.
4. Se a rota nao for publica, o guard extrai o token do header `Authorization` no formato Bearer.
5. O JWT tem assinatura e expiracao validadas.
6. Quando valido, os dados `id`, `email` e `role` sao disponibilizados em `req.user`.
7. O controller processa a requisicao.
8. Quando o token estiver ausente, expirado, malformado ou invalido, a requisicao e encerrada com erro 401 antes de chegar ao controller.

---

## 5. Respostas Esperadas

### 5.1 Rota Protegida com Token Valido

A requisicao deve seguir o fluxo normal da rota. A identidade em `req.user` deve conter `id`, `email` e `role` extraidos do token validado.

### 5.2 Rota Protegida sem Token

Deve retornar `401 Unauthorized` quando o header `Authorization` estiver ausente.

### 5.3 Rota Protegida com Token Expirado

Deve retornar `401 Unauthorized` quando o token tiver expirado.

### 5.4 Rota Protegida com Token Invalido

Deve retornar `401 Unauthorized` quando o token estiver malformado ou tiver assinatura invalida.

### 5.5 Rota Publica

As rotas `POST /auth/register` e `POST /auth/login` devem aceitar requisicoes sem header `Authorization` e manter os contratos de resposta definidos nas specs anteriores.

---

## 6. Criterios de Aceite

### CA-01: Protecao Global Padrao

- [ ] O guard JWT esta registrado globalmente no `users-service`
- [ ] Uma rota sem metadata `isPublic` exige autenticacao sem precisar declarar guard local
- [ ] Uma requisicao sem token a uma rota protegida retorna `401`

### CA-02: Extracao e Validacao de Token

- [ ] Um token valido no formato `Authorization: Bearer <token>` e aceito em rota protegida
- [ ] Um token ausente retorna `401`
- [ ] Um token expirado retorna `401`
- [ ] Um token com assinatura invalida retorna `401`
- [ ] Um token malformado retorna `401`

### CA-03: Identidade em req.user

- [ ] Um token valido com `sub`, `email` e `role` disponibiliza `req.user.id`, `req.user.email` e `req.user.role`
- [ ] `req.user.id` corresponde ao `sub` do token
- [ ] `req.user` nao contem `password` nem hash de senha

### CA-04: Rotas Publicas Atuais

- [ ] `POST /auth/register` funciona sem header `Authorization`
- [ ] `POST /auth/login` funciona sem header `Authorization`
- [ ] As duas rotas estao explicitamente marcadas como publicas

### CA-05: Cobertura Automatizada

- [ ] Existem testes unitarios para a estrategia JWT cobrindo a transformacao do payload em identidade autenticada
- [ ] Existem testes unitarios para o guard cobrindo rota publica e rota protegida
- [ ] Existem testes de integracao que verificam rejeicao 401 para token ausente, expirado e invalido em um contexto de rota protegida, sem adicionar endpoint de aplicacao
- [ ] Existem testes de integracao que confirmam o acesso sem token a `POST /auth/register` e `POST /auth/login`
- [ ] `pnpm test` e `pnpm test:e2e` executam sem falhas

---

## 7. Fora de Escopo

- Criacao de novos endpoints
- `RoleGuard` ou qualquer autorizacao baseada em papeis
- `SessionGuard`, sessoes e refresh tokens
- Logout ou revogacao de tokens
- Consulta ao banco para verificar status, existencia ou alteracoes do usuario a cada requisicao
- Rate limiting
- Documentacao Swagger ou OpenAPI
- Integracao com outros microservicos

---

## 8. Resultado Esperado

Ao concluir esta spec, o `users-service` deve adotar autenticacao JWT como padrao global. Apenas as rotas de cadastro e login devem permanecer publicas, e futuras rotas do servico devem nascer protegidas por padrao.
