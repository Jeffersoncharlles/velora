# SPEC: Registro de Usuario

## Dados de Referencia

**Serviço:** users-service  
**Porta:** 3000  
**Status:** Pendente  
**Criado em:** 2026-08-31  
**Depende de:** [01-scaffold](./01-scaffold.md)

## Objetivo

Disponibilizar o registro de novos usuarios no `users-service` do marketplace, persistindo os dados na entidade `User` existente e protegendo a senha por meio de hash bcrypt.

## Escopo Funcional

- Criar um `AuthModule` responsavel pelas funcionalidades de autenticacao previstas nesta etapa.
- O `AuthModule` deve conter um controller para a exposicao das rotas de autenticacao e um service para as regras de negocio do registro.
- Disponibilizar exclusivamente o endpoint `POST /auth/register`.
- O endpoint deve receber os dados definidos no DTO de criacao de usuario.
- Quando os dados forem validos e o email ainda nao existir, deve criar um novo usuario no banco de dados.
- Antes da criacao, deve verificar se ja existe usuario com o email informado.
- Caso o email ja esteja cadastrado, deve retornar HTTP `409 Conflict` e nao criar outro usuario.
- A senha recebida deve ser armazenada somente como hash bcrypt com 10 salt rounds.
- A senha em texto plano nao pode ser persistida, retornada ao cliente, exposta em mensagens de erro ou registrada em logs da aplicacao.
- O campo `status` deve ser definido automaticamente como `active` na criacao e nao pode ser controlado pelo cliente.
- O campo `role` deve assumir exclusivamente um dos valores validos enviados pelo cliente: `seller` ou `buyer`.
- A resposta de sucesso nunca deve conter o campo `password`.
- A integridade da unicidade do email deve ser preservada tambem pelo banco de dados para cobrir tentativas concorrentes de cadastro.

## DTO de Criacao

O payload de entrada do `POST /auth/register` deve aceitar somente os campos abaixo.

| Campo | Obrigatorio | Regras de validacao |
| --- | --- | --- |
| `email` | Sim | Deve ser uma string em formato de email valido. |
| `password` | Sim | Deve ser uma string com, no minimo, 6 caracteres. |
| `firstName` | Sim | Deve ser uma string com, no maximo, 100 caracteres. |
| `lastName` | Sim | Deve ser uma string com, no maximo, 100 caracteres. |
| `role` | Sim | Deve ser `seller` ou `buyer`. |

- Propriedades ausentes, invalidas ou nao previstas devem resultar em erro de validacao.
- O payload nao deve aceitar campos gerenciados pelo servidor, incluindo `id`, `status`, `createdAt` e `updatedAt`.
- As mensagens de validacao devem identificar de forma clara o campo invalido e a regra violada.

## Estrutura de Dados Persistida

O registro deve utilizar a entidade `User` existente, sem ampliar sua estrutura.

| Campo | Origem e comportamento |
| --- | --- |
| `id` | Gerado automaticamente pela persistencia. |
| `email` | Obtido do payload validado e unico no banco de dados. |
| `password` | Hash bcrypt da senha informada, com 10 salt rounds. |
| `firstName` | Obtido do payload validado. |
| `lastName` | Obtido do payload validado. |
| `role` | Obtido do payload validado; somente `seller` ou `buyer`. |
| `status` | Definido automaticamente como `active`. |
| `createdAt` | Preenchido automaticamente na criacao. |
| `updatedAt` | Preenchido automaticamente na criacao e em alteracoes futuras. |

## Respostas Esperadas

### `201 Created`

Deve ser retornado quando o usuario for criado com sucesso.

O corpo da resposta deve conter:

- `id`
- `email`
- `firstName`
- `lastName`
- `role`
- `status`
- `createdAt`
- `updatedAt`

O campo `password` nao deve constar na resposta.

### `400 Bad Request`

Deve ser retornado quando o payload estiver ausente, contiver dados invalidos ou possuir propriedades nao permitidas.

O corpo da resposta deve incluir uma lista de erros de validacao claros, associando cada mensagem ao campo ou regra invalida.

### `409 Conflict`

Deve ser retornado quando o email informado ja estiver associado a um usuario existente.

A resposta deve informar claramente que o email ja esta cadastrado, sem revelar dados do usuario existente.

## Fora de Escopo

- Login.
- JWT, tokens de acesso ou refresh tokens.
- Logout, sessoes, guards ou autorizacao.
- Confirmacao ou verificacao de email.
- Recuperacao, alteracao ou redefinicao de senha.
- Endpoints adicionais de autenticacao ou usuarios.
- Integracoes com API Gateway, mensageria ou outros microservicos.

## Criterios de Aceite

- Existe um `AuthModule` com controller e service dedicados ao fluxo de registro.
- Existe exclusivamente o endpoint de autenticacao `POST /auth/register` previsto por esta SPEC.
- Uma requisicao com `email`, `password`, `firstName`, `lastName` e `role` validos cria um usuario e retorna HTTP `201`.
- O usuario criado persiste todos os dados permitidos pelo DTO e possui `status` igual a `active`.
- O valor persistido em `password` nao corresponde a senha fornecida em texto plano e utiliza hash bcrypt com 10 salt rounds.
- Nenhuma resposta de sucesso ou erro retorna o campo `password` ou seu hash.
- Uma tentativa de cadastro com email existente retorna HTTP `409` e nao cria um segundo registro.
- Tentativas concorrentes de cadastro do mesmo email resultam em, no maximo, um usuario persistido.
- Um email ausente ou em formato invalido retorna HTTP `400` com mensagem clara para `email`.
- Uma senha ausente ou com menos de 6 caracteres retorna HTTP `400` com mensagem clara para `password`.
- `firstName` ou `lastName` ausentes ou com mais de 100 caracteres retornam HTTP `400` com mensagens claras para o campo correspondente.
- Um `role` ausente ou diferente de `seller` e `buyer` retorna HTTP `400` com mensagem clara para `role`.
- Campos nao previstos, inclusive `id`, `status`, `createdAt` e `updatedAt`, retornam HTTP `400`.
- Nenhum usuario e persistido quando a requisicao termina com HTTP `400` ou `409`.
- A implementacao nao inclui login, JWT, nem outro endpoint de autenticacao alem do registro definido nesta SPEC.
