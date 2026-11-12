// src/config/configuration.ts

export default () => ({
  app: {
    name: 'CheckCadete API',
    version: '1.0.0',
    env: process.env.NODE_ENV ?? 'development',
    port: parseInt(process.env.PORT ?? '3000', 10),
    frontendUrl: process.env.APP_FRONTEND_URL,
    adminFrontendUrl: process.env.ADMIN_FRONTEND_URL,
  },

  // Em produção o app e o admin vivem em subdomínios diferentes: o cookie de
  // sessão tem de ser do domínio pai (ex.: ".42luanda.com") para os dois o verem.
  // Sem COOKIE_DOMAIN o cookie fica só no host actual (comportamento local).
  cookies: {
    domain: process.env.COOKIE_DOMAIN || undefined,
    secure: process.env.COOKIE_SECURE === 'true',
  },

  database: {
    url: process.env.DATABASE_URL,
  },

  redis: {
    host: process.env.REDIS_HOST,
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
  },

  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN,

    refreshSecret: process.env.JWT_REFRESH_SECRET,
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN,

    algorithm: process.env.JWT_ALGORITHM,
  },

  security: {
    intraTokenEncryptionKey:
      process.env.INTRA_TOKEN_ENCRYPTION_KEY ?? process.env.JWT_SECRET,
  },

  oauth: {
    clientId: process.env.INTRA_CLIENT_ID,
    clientSecret: process.env.INTRA_CLIENT_SECRET,
    redirectUri: process.env.INTRA_REDIRECT_URI,

    baseUrl: process.env.INTRA_BASE_URL,
    oauthUrl: process.env.INTRA_OAUTH_URL,
  },
  storage: {
    endpoint: process.env.MINIO_ENDPOINT,
    port: Number(process.env.MINIO_PORT ?? 9000),
    accessKey: process.env.MINIO_ACCESS_KEY,
    secretKey: process.env.MINIO_SECRET_KEY,
    bucket: process.env.MINIO_BUCKET,
    useSsl:
      process.env.MINIO_USE_SSL === 'true',
    // Prefixo público dos links assinados (ex.: "/storage"). O endpoint interno
    // ("http://minio:9000") não é acessível pelo browser; os frontends
    // reencaminham /storage para o MinIO. Vazio = links com o endpoint interno.
    publicUrl: process.env.STORAGE_PUBLIC_URL || undefined,
  },
  crypto: {
    qrCodeKey: process.env.KEY_CRYPTO_QR_CODE,
  },

  pace: {
    campusId: parseInt(process.env.PACE_CAMPUS_ID ?? '68', 10), // Só os webhooks deste campus são considerados
    campusName: process.env.PACE_CAMPUS_NAME ?? '42 Luanda', // Valor da coluna campus_name no CSV do SMT
    timezone: process.env.PACE_TIMEZONE ?? 'Africa/Luanda',
    paceWebhookSecret: process.env.PACE_WEBHOOK_SECRET, // X-Secret do webhook "Pace System → User"
    freezeWebhookSecret: process.env.FREEZE_WEBHOOK_SECRET, // X-Secret dos webhooks "Freeze Management"
    suspensionTolerance: parseInt(process.env.PACE_SUSPENSION_TOLERANCE ?? '5', 10), // Margem acima do nº confirmado pelo staff
  },

  workstations: {
    campusId: parseInt(process.env.WS_CAMPUS_ID ?? '68', 10), // Campus cujas sessões (locations) da Intra são acompanhadas
    locationsSyncEnabled: process.env.WS_LOCATIONS_SYNC_ENABLED !== 'false', // false = não consulta a Intra (ex.: em desenvolvimento)
  },

  notifications: {
    // Chaves VAPID do Web Push (npx web-push generate-vapid-keys). Sem elas, as notificações
    // ficam só no centro de notificações (sem push).
    vapidPublicKey: process.env.VAPID_PUBLIC_KEY,
    vapidPrivateKey: process.env.VAPID_PRIVATE_KEY,
    vapidSubject: process.env.VAPID_SUBJECT ?? 'mailto:suporte@42luanda.com', // Contacto para os serviços de push
  },

  slack: {
    // Bot token da app CheckCadete no Slack (xoxb-…). Sem ele, não há mensagens no Slack.
    botToken: process.env.SLACK_BOT_TOKEN || undefined,
    // Canal de cada destino (ver SLACK_DESTINATIONS). Sem canal próprio, o destino usa o default.
    // O bot tem de ser membro de cada canal (/invite @CheckCadete).
    channels: {
      default: process.env.SLACK_DEFAULT_CHANNEL_ID || undefined,
      staff: process.env.SLACK_STAFF_CHANNEL_ID || undefined, // Alertas operacionais do staff
      meals: process.env.SLACK_MEALS_CHANNEL_ID || undefined, // Refeições servidas e avaliações
    },
  },

  access: {
    // Super admins: acesso total ao painel e os únicos que gerem as permissões do staff.
    // Verificado em cada pedido: tirar um login daqui retira o acesso de imediato.
    superAdmins: (process.env.SUPER_ADMINS ?? '')
      .split(',')
      .map((login) => login.trim().toLowerCase())
      .filter(Boolean),
  },
});
