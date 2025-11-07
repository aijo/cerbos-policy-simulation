export const appConfig = {
  cerbos: {
    // Cerbos server connection details
    hostname: process.env.CERBOS_HOST || 'localhost',
    httpPort: parseInt(process.env.CERBOS_HTTP_PORT || '3593'),
    grpcPort: parseInt(process.env.CERBOS_GRPC_PORT || '3592'),

    // Use gRPC for better performance
    useGRPC: process.env.CERBOS_USE_GRPC !== 'false',

    // TLS configuration for production
    tls: process.env.CERBOS_TLS_ENABLED === 'true',
    tlsCert: process.env.CERBOS_TLS_CERT,

    // Connection settings
    maxRetries: parseInt(process.env.CERBOS_MAX_RETRIES || '3'),
    timeout: parseInt(process.env.CERBOS_TIMEOUT || '5000'), // milliseconds
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB || '0'),

    // Cache TTL for authorization decisions (in seconds)
    cacheTTL: parseInt(process.env.CACHE_TTL || '300'), // 5 minutes
  },

  app: {
    port: parseInt(process.env.APP_PORT || '3000'),
    env: process.env.NODE_ENV || 'development',
    logLevel: process.env.LOG_LEVEL || 'info',
  },

  audit: {
    enabled: process.env.AUDIT_ENABLED !== 'false',
    logPath: process.env.AUDIT_LOG_PATH || './logs/audit',
  },
};

export type AppConfig = typeof appConfig;
