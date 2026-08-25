import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import helmet from 'helmet';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';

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
    origin: (origin, callback)=>{
      if(!origin) {
       return callback(null, true);
      } 
      // Verificar se a origem está na lista de origens permitidas
      const allwoedOrigins = process.env.CORS_ORIGINS?.split(',') || ['*'];
      if(allwoedOrigins.includes(origin)) {
        callback(null, true);
      }
      callback(new Error('Not allowed by CORS'));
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

  const config = new DocumentBuilder()
    .setTitle('Velora API Gateway')
    .setDescription('API Gateway para o Velora')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  const port = process.env.PORT || 3005;
  await app.listen(port);
  
  console.log(`🚀 API Gateway is running on: http://localhost:${port}`);
  console.log(`📚 Swagger documentation is available at: http://localhost:${port}/api`);

}
bootstrap();
