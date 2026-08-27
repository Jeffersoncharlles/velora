import z from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().default(3005),
  JWT_SECRET: z.string().default('your_jwt_secret_key'),
  USERS_SERVICE_URL: z.string().default('http://localhost:3000'),
  PRODUCTS_SERVICE_URL: z.string().default('http://localhost:3001'),
  CHECKOUT_SERVICE_URL: z.string().default('http://localhost:3003'),
  PAYMENT_SERVICE_URL: z.string().default('http://localhost:3004'),
  CORS_ORIGIN: z.string().default('*'),
});

const env = envSchema.safeParse(process.env);

if (!env.success) {
  console.error('Invalid environment variables:', env.error.flatten().fieldErrors);
  process.exit(1);
}

export { env };
