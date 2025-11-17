export declare const appConfig: {
    cerbos: {
        hostname: string;
        httpPort: number;
        grpcPort: number;
        useGRPC: boolean;
        tls: boolean;
        tlsCert: string | undefined;
        maxRetries: number;
        timeout: number;
    };
    cerbosAdmin: {
        baseUrl: string;
        username: string;
        password: string;
    };
    db: {
        dsn: string;
    };
    redis: {
        host: string;
        port: number;
        password: string | undefined;
        db: number;
        cacheTTL: number;
    };
    app: {
        port: number;
        env: string;
        logLevel: string;
    };
    audit: {
        enabled: boolean;
        logPath: string;
    };
};
export type AppConfig = typeof appConfig;
//# sourceMappingURL=app.config.d.ts.map