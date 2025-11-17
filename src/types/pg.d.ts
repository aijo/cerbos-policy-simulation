declare module 'pg' {
  export interface PoolConfig {
    connectionString?: string;
    [key: string]: any;
  }

  export interface QueryResult<R = any> {
    rows: R[];
    rowCount: number;
  }

  export class Pool {
    constructor(config?: PoolConfig);
    query<R = any>(text: string, params?: any[]): Promise<QueryResult<R>>;
    on(event: 'error', listener: (err: any) => void): void;
  }
}

