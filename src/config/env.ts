import 'dotenv/config';

const required = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env ${k}`);
  return v;
};

const parseCorsOrigins = (origins?: string): string[] => {
  if (!origins) return ['http://localhost:3000'];
  return origins.split(',').map(s => s.trim()).filter(Boolean);
};

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3000),

  baseDomain: required('BASE_DOMAIN'),
  appSub: process.env.APP_SUBDOMAIN ?? 'app',
  adminSub: process.env.ADMIN_SUBDOMAIN ?? 'admin',
  apiSub: process.env.API_SUBDOMAIN ?? 'api',

  apiUrl: process.env.PUBLIC_API_URL ?? `https://${process.env.API_SUBDOMAIN}.${process.env.BASE_DOMAIN}`,
  appUrl: process.env.PUBLIC_APP_URL ?? `https://${process.env.APP_SUBDOMAIN}.${process.env.BASE_DOMAIN}`,
  adminUrl: process.env.PUBLIC_ADMIN_URL ?? `https://${process.env.ADMIN_SUBDOMAIN}.${process.env.BASE_DOMAIN}`,

  corsOrigins: parseCorsOrigins(process.env.FRONTEND_ORIGINS),

  jwtCookieName: process.env.JWT_COOKIE_NAME ?? 'bz_sess',
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',

  databaseUrl: required('DATABASE_URL'),

  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  redisPassword: process.env.REDIS_PASSWORD ?? '',
  redisDb: Number(process.env.REDIS_DB ?? 0),

  smtp: {
    host: required('SMTP_HOST'),
    port: Number(required('SMTP_PORT')),
    secure: (process.env.SMTP_SECURE ?? 'false') === 'true',
    user: required('SMTP_USER'),
    pass: required('SMTP_PASS'),
    fromName: required('EMAIL_FROM_NAME'),
    fromAddress: required('EMAIL_FROM_ADDRESS'),
  },

  openaiKey: process.env.OPENAI_API_KEY ?? '',
  openaiModel: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
};
