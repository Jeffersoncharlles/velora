

export const CorsConfig = {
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
  }