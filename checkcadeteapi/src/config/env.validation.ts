import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),

  PORT: Joi.number().default(3000),

  APP_FRONTEND_URL: Joi.string().uri().required(),
  ADMIN_FRONTEND_URL: Joi.string().uri().optional(),

  DATABASE_URL: Joi.string().required(),

  REDIS_HOST: Joi.string().default('localhost'),
  REDIS_PORT: Joi.number().default(6379),

  JWT_SECRET: Joi.string().required(),
  JWT_EXPIRES_IN: Joi.string().required(),

  JWT_REFRESH_SECRET: Joi.string().required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().required(),

  JWT_ALGORITHM: Joi.string()
    .valid('HS256', 'HS384', 'HS512')
    .default('HS256'),

  INTRA_CLIENT_ID: Joi.string().required(),
  INTRA_CLIENT_SECRET: Joi.string().required(),
  INTRA_REDIRECT_URI: Joi.string().uri().required(),

  INTRA_BASE_URL: Joi.string().uri().required(),
  INTRA_OAUTH_URL: Joi.string().uri().required(),

  MINIO_ENDPOINT: Joi.string().required(),
  MINIO_PORT: Joi.number().default(9000),
  MINIO_ACCESS_KEY: Joi.string().required(),
  MINIO_SECRET_KEY: Joi.string().required(),
  MINIO_BUCKET: Joi.string().required(),
  MINIO_USE_SSL: Joi.boolean().default(false),
  STORAGE_PUBLIC_URL: Joi.string().allow('').optional(),
  COOKIE_DOMAIN: Joi.string().allow('').optional(),
  COOKIE_SECURE: Joi.boolean().default(false),

  KEY_CRYPTO_QR_CODE: Joi.string().required(),

  // Opcionais: sem o secret, o webhook correspondente responde 503
  PACE_WEBHOOK_SECRET: Joi.string().min(32).allow('').optional(),
  FREEZE_WEBHOOK_SECRET: Joi.string().min(32).allow('').optional(),
  PACE_CAMPUS_ID: Joi.number().integer().default(68),
  PACE_CAMPUS_NAME: Joi.string().default('42 Luanda'),
  PACE_TIMEZONE: Joi.string().default('Africa/Luanda'),
  PACE_SUSPENSION_TOLERANCE: Joi.number().integer().min(0).default(5),

  WS_CAMPUS_ID: Joi.number().integer().default(68),
  WS_LOCATIONS_SYNC_ENABLED: Joi.boolean().default(true),

  // Opcionais: sem as chaves, não há Web Push (as notificações ficam só na app)
  VAPID_PUBLIC_KEY: Joi.string().allow('').optional(),
  VAPID_PRIVATE_KEY: Joi.string().allow('').optional(),
  VAPID_SUBJECT: Joi.string().pattern(/^(mailto:|https:\/\/)/).optional(),

  // Opcionais: sem o token, nada é publicado no Slack; sem canal próprio, o destino usa o default
  SLACK_BOT_TOKEN: Joi.string().pattern(/^xoxb-/).allow('').optional(),
  SLACK_APP_TOKEN: Joi.string().pattern(/^xapp-/).allow('').optional(), // Socket Mode (fase 2, ainda não usado)
  SLACK_DEFAULT_CHANNEL_ID: Joi.string().pattern(/^[CG][A-Z0-9]+$/).allow('').optional(),
  SLACK_STAFF_CHANNEL_ID: Joi.string().pattern(/^[CG][A-Z0-9]+$/).allow('').optional(),
  SLACK_MEALS_CHANNEL_ID: Joi.string().pattern(/^[CG][A-Z0-9]+$/).allow('').optional(),

  // Logins da Intra com controlo total do painel admin, separados por vírgula (ex.: ateca,outro)
  SUPER_ADMINS: Joi.string().allow('').default(''),
});