# SPEC: Login com JWT

## Dados de Referencia

**Serviço:** users-service  
**Porta:** 3000  
**Status:** Pendente  
**Criado em:** 2026-08-31  
**Depende de:** [02-user-registration](./02-user-registration.md)

## Objetivo

Disponibilizar a autenticacao de usuarios cadastrados por meio de `POST /auth/login`, validando suas credenciais e retornando um JWT com validade de 24 horas.

## Escopo Funcional

- Estender o `AuthModule` existente para suportar o fluxo de login.
- Disponibilizar exclusivamente o endpoint `POST /auth/login` para esta funcionalidade.
- O endpoint deve receber os dados definidos no DTO de login.
- O servico deve buscar o usuario pelo email informado.
- Quando o email nao corresponder a um usuario existente, o endpoint deve retornar HTTP `401 Unauthorized` com a mensagem exata `Credenciais inválidas`.
- Quando o usuario existir, a senha recebida deve ser comparada com o hash bcrypt armazenado no campo `password`.
- Quando a senha nao corresponder ao hash armazenado, o endpoint deve retornar HTTP `401 Unauthorized` com a mensagem exata `Credenciais inválidas`.
- A mesma mensagem generica deve ser usada para email inexistente e senha incorreta, sem revelar qual credencial falhou.
- A verificacao de conta ativa deve ocorrer somente apos a validacao da senha, para nao expor o estado de contas a requisicoes com credenciais invalidas.
- Quando as credenciais forem validas, mas o `status` do usuario for diferente de `active`, o endpoint deve retornar HTTP `401 Unauthorized` com a mensagem exata `Conta inativa`.
- Quando as credenciais forem validas e a conta estiver ativa, o servico deve gerar um JWT com expiracao de 24 horas.
- O token deve ser assinado com o valor fornecido pela variavel de ambiente `JWT_SECRET`.
- `JWT_SECRET` deve ser obrigatoria para a aplicacao e nao pode possuir valor padrao ou ser definida diretamente no codigo-fonte.
- O endpoint deve retornar o usuario autenticado sem o campo `password`, junto com o token JWT gerado.
- As dependencias de autenticacao devem ser compativeis com NestJS, `@nestjs/jwt`, `@nestjs/passport`, `passport`, `passport-jwt` e `bcryptjs`.

## DTO de Login

O payload de entrada do `POST /auth/login` deve aceitar somente os campos abaixo.

| Campo | Obrigatorio | Regras de validacao |
| --- | --- | --- |
| `email` | Sim | Deve ser uma string em formato de email valido. |
| `password` | Sim | Deve ser uma string com, no minimo, 6 caracteres. |

- Propriedades ausentes, invalidas ou nao previstas devem resultar em erro de validacao.
- As mensagens de validacao devem identificar claramente o campo invalido e a regra violada.

## Configuracao de Ambiente

| Variavel | Obrigatoria | Finalidade |
| --- | --- | --- |
| `JWT_SECRET` | Sim | Chave secreta usada para assinar os tokens JWT emitidos pelo servico. |

- O arquivo de exemplo de ambiente deve documentar `JWT_SECRET` sem incluir um segredo real.
- O segredo nao pode ser exposto em respostas HTTP, logs ou mensagens de erro.

## Estrutura do Payload JWT

Todo token emitido deve conter os seguintes dados de negocio:

| Claim | Origem | Regra |
| --- | --- | --- |
| `sub` | `User.id` | UUID do usuario autenticado. |
| `email` | `User.email` | Email do usuario autenticado. |
| `role` | `User.role` | Deve ser `seller` ou `buyer`. |

- O token deve possuir expiracao de 24 horas a partir de sua emissao.
- O payload JWT nao deve conter `password`, hash de senha, `status`, timestamps ou outros dados nao definidos nesta SPEC.

## Estrutura da Resposta de Sucesso

O corpo de uma resposta HTTP `200 OK` deve possuir a seguinte estrutura funcional:

| Campo | Conteudo |
| --- | --- |
| `user` | Dados publicos do usuario autenticado. |
| `token` | JWT assinado e valido por 24 horas. |

O objeto `user` deve conter:

- `id`
- `email`
- `firstName`
- `lastName`
- `role`
- `status`
- `createdAt`
- `updatedAt`

O objeto `user` nunca deve conter `password`.

## Respostas Esperadas

### `200 OK`

Deve ser retornado quando o email e a senha forem validos e a conta estiver com `status` igual a `active`.

Deve retornar um objeto com `user` sem `password` e `token` contendo um JWT valido.

### `400 Bad Request`

Deve ser retornado quando o payload estiver ausente, contiver dados invalidos ou possuir propriedades nao permitidas.

O corpo da resposta deve incluir uma lista de erros de validacao claros, associando cada mensagem ao campo ou regra invalida.

### `401 Unauthorized`

Deve ser retornado nas seguintes situacoes:

- Email inexistente: mensagem `Credenciais inválidas`.
- Senha incorreta: mensagem `Credenciais inválidas`.
- Conta inativa com credenciais validas: mensagem `Conta inativa`.

Nenhuma resposta `401` pode retornar o objeto do usuario, token, senha ou hash de senha.

## Fora de Escopo

- Guards de autenticacao.
- Protecao de rotas existentes ou futuras.
- Estrategia JWT para validacao de requisicoes autenticadas.
- Autorizacao baseada em papel.
- Sessoes.
- Refresh tokens, rotacao ou revogacao de tokens.
- Logout.
- Recuperacao, alteracao ou redefinicao de senha.
- Confirmacao ou verificacao de email.
- Endpoints adicionais de autenticacao.
- Integracoes com API Gateway, mensageria ou outros microservicos.

## Criterios de Aceite

- O `AuthModule` existente disponibiliza `POST /auth/login` sem remover ou alterar o comportamento de `POST /auth/register`.
- Uma requisicao valida com email existente, senha correta e conta ativa retorna HTTP `200`.
- A resposta HTTP `200` possui `user` e `token`.
- O objeto `user` retornado possui `id`, `email`, `firstName`, `lastName`, `role`, `status`, `createdAt` e `updatedAt`, e nao possui `password`.
- O token retornado pode ser validado usando `JWT_SECRET` e possui `sub`, `email` e `role` correspondentes ao usuario autenticado.
- O token possui expiracao de 24 horas a partir de sua emissao.
- O token nao possui `password`, hash de senha, `status` ou timestamps no payload de negocio.
- Um email inexistente retorna HTTP `401` com a mensagem exata `Credenciais inválidas`, sem usuario ou token.
- Uma senha incorreta retorna HTTP `401` com a mensagem exata `Credenciais inválidas`, sem usuario ou token.
- Email inexistente e senha incorreta retornam a mesma mensagem de erro.
- Uma conta inativa com email e senha validos retorna HTTP `401` com a mensagem exata `Conta inativa`, sem usuario ou token.
- Email invalido, senha ausente, senha com menos de 6 caracteres e propriedades nao permitidas retornam HTTP `400` com erros de validacao claros.
- `JWT_SECRET` e obtida exclusivamente da configuracao de ambiente, sem segredo padrao ou segredo definido diretamente no codigo-fonte.
- A implementacao nao adiciona guards, protecao de rotas, sessoes, refresh tokens ou mecanismos alem da emissao basica de JWT definida nesta SPEC.
