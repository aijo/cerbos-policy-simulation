/**
 * Cerbos Client - Wrapper around the Cerbos SDK
 */

import { GRPC as Cerbos } from '@cerbos/grpc';
import { HTTP as CerbosHTTP } from '@cerbos/http';
import { appConfig } from '../../config/app.config';
import { Principal } from '../models/principal.model';
import { Resource } from '../models/resource.model';

export type CerbosClientType = Cerbos | CerbosHTTP;

/**
 * Singleton Cerbos Client
 */
class CerbosClient {
  private static instance: CerbosClient;
  private client: CerbosClientType | null = null;

  private constructor() {}

  public static getInstance(): CerbosClient {
    if (!CerbosClient.instance) {
      CerbosClient.instance = new CerbosClient();
    }
    return CerbosClient.instance;
  }

  /**
   * Initialize the Cerbos client
   */
  public async connect(): Promise<void> {
    if (this.client) {
      return; // Already connected
    }

    const { cerbos } = appConfig;

    try {
      if (cerbos.useGRPC) {
        // Use gRPC for better performance
        this.client = new Cerbos(`${cerbos.hostname}:${cerbos.grpcPort}`, {
          tls: cerbos.tls,
        });
      } else {
        // Use HTTP for simplicity
        const protocol = cerbos.tls ? 'https' : 'http';
        this.client = new CerbosHTTP(`${protocol}://${cerbos.hostname}:${cerbos.httpPort}`);
      }

      console.log('✅ Cerbos client connected successfully');
    } catch (error) {
      console.error('❌ Failed to connect to Cerbos:', error);
      throw new Error('Failed to initialize Cerbos client');
    }
  }

  /**
   * Get the Cerbos client instance
   */
  public getClient(): CerbosClientType {
    if (!this.client) {
      throw new Error('Cerbos client not initialized. Call connect() first.');
    }
    return this.client;
  }

  /**
   * Check if client is connected
   */
  public isConnected(): boolean {
    return this.client !== null;
  }

  /**
   * Disconnect the client
   */
  public async disconnect(): Promise<void> {
    if (this.client && 'close' in this.client) {
      // gRPC client has a close method
      // await this.client.close();
    }
    this.client = null;
    console.log('Cerbos client disconnected');
  }

  /**
   * Health check
   */
  public async healthCheck(): Promise<boolean> {
    try {
      const client = this.getClient();

      // Perform a simple check request
      const testPrincipal: Principal = {
        id: 'health-check',
        roles: ['RM'],
        attr: {
          bu: 'SME',
          division: 'Business Banking L1',
          team_group: 'TG1',
          team: 'Northest 1',
          sub_team: 'TL 1',
          coverage_area: 'Area 1',
        },
      };

      const testResource: Resource = {
        id: 'customer:health-check',
        kind: 'customer',
        attr: {
          oc_code: '2000',
          owner: {
            id: 'user:health-check',
            role: 'RM',
            bu: 'SME',
            division: 'Business Banking L1',
            team_group: 'TG1',
            team: 'Northest 1',
            sub_team: 'TL 1',
            coverage_area: 'Area 1',
            manager_id: 'user:health-manager',
          },
        },
      };

      await client.checkResource({
        principal: testPrincipal,
        resource: testResource,
        actions: ['read'],
      });

      return true;
    } catch (error) {
      console.error('Cerbos health check failed:', error);
      return false;
    }
  }
}

// Export singleton instance
export const cerbosClient = CerbosClient.getInstance();

// Export helper to ensure connection
export async function ensureCerbosConnection(): Promise<CerbosClientType> {
  if (!cerbosClient.isConnected()) {
    await cerbosClient.connect();
  }
  return cerbosClient.getClient();
}
