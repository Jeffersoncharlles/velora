import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import helmet from 'helmet';
import { SwaggerModule } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerConfig } from './config/swagger.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(helmet({
    contentSecurityPolicy: {
      directives:{
        defaultSrc: ["'self'"],//fonte padrão de onde os recursos podem ser carregados
        scriptSrc: ["'self'", "'unsafe-inline'"], //fonte de css inline
        styleSrc: ["'self'", "'unsafe-inline'"],//fonte de css
        imgSrc: ["'self'", 'data:', 'https:'],//fonte de imagens
      },
    },
    crossOriginEmbedderPolicy: false, // desabilitar a política de segurança de recursos incorporados
    hsts:{
      maxAge: 31536000, // 1 ano em segundos forcar o uso de HTTPS
      includeSubDomains: true, // aplicar a política a todos os subdomínios
      preload:true,// permitir que o site seja incluído na lista de pré-carregamento do HSTS
    }
  }))
  app.enableCors({
   origin: (origin, callback) => {
      if (!origin) return callback(null, true);

      const allowedOrigins = process.env.CORS_ORIGIN?.split(',') || ['*'];

      if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE'], // Métodos permitidos
    allowedHeaders: [
      'Content-Type',
      'Accept',
      'X-Requested-With',
      'Authorization',
      'Origin',
      'Access-Control-Request-Method',
      'Access-Control-Request-Headers',
    ], // Cabeçalhos permitidos
    credentials: true, // Permitir envio de cookies
    maxAge: 86400, // 24 horas - Tempo em segundos que o resultado da requisição prévia pode ser armazenado em cache
  });

  app.useGlobalPipes(new ValidationPipe({
    whitelist: true, // Remove propriedades não definidas no DTO
    forbidNonWhitelisted: true, // Retorna erro se houver propriedades não definidas no DTO
    transform: true, // Transforma os tipos de dados para os tipos definidos no DTO
  }));

  const document = SwaggerModule.createDocument(app, SwaggerConfig);
  SwaggerModule.setup('api', app, document,{
    swaggerOptions: {
      persistAuthorization: true, // Mantém o token de autorização entre as sessões
    },
    customSiteTitle: 'Velora API Gateway Documentation', // Título personalizado para a documentação
    customCss:`
    .swagger-ui .topbar { display: none; }
    .swagger-ui .info .title {color: #3b82f6; font-size: 2em; font-weight: bold;}
    .swagger-ui .info .description {color: #6b7280; font-size: 1.2em;}

    `, // Oculta a barra superior da documentação
    // customfavIcon: '/favicon.ico', // Ícone personalizado para a documentação
  });

  const port = process.env.PORT || 3005;
  await app.listen(port);
  
  console.log(`🚀 API Gateway is running on: http://localhost:${port}`);
  console.log(`📚 Swagger documentation is available at: http://localhost:${port}/api`);

}
bootstrap();
