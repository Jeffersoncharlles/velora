import { DocumentBuilder } from "@nestjs/swagger";




export const SwaggerConfig = {
  ...new DocumentBuilder()
    .setTitle('Velora API Gateway')
    .setDescription(`
      API Gateway para o sistema Velora com microservices.

        Serviços Disponíveis:
          - Users Service: Autenticação e gestão de usuários
          - Products Service: Catálogo e gestão de produtos
          - Checkout Service: Carrinho e processamento de pedidos
          - Payments Service: Processamento de pagamentos

          Autenticação:
          - Use JWT Bearer token para rotas protegidas
          - Use Session token para validação de sessão

      `)
    .setVersion('1.0')
    .setContact(
      'Velora Team', 
      'https://velora.com', 
      'dev@velora.com'
    )
    .setLicense('MIT', 'https://opensource.org/licenses/MIT')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter JWT token to access protected routes',
        in: 'header',
      },
      'JWT-auth'
    )
    .addApiKey(
      {
        type: 'apiKey',
        name: 'session-token',
        in: 'header',
        description: 'Enter session token to validate session',
      },
      'Session-auth'
    )
    .addTag('Authentication', 'Endpoints para autenticação e autorização')
    .addTag('Users', 'Endpoints para gestão de usuários')
    .addTag('Products', 'Endpoints para catálogo de produtos')
    .addTag('Checkout', 'Endpoints para carrinho e pedidos')
    .addTag('Payments', 'Endpoints para processamento de pagamentos')
    .addTag('Health', 'Endpoints para monitoramento de saúde')
    .build()
}