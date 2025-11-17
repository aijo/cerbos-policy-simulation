/**
 * Audit Logger - Logs authorization decisions for compliance
 */

import * as fs from 'fs';
import * as path from 'path';
import { appConfig } from '../../config/app.config';
import { Principal } from '../models/principal.model';
import { Resource } from '../models/resource.model';

export interface AuditLogEntry {
  timestamp: string;
  principalId: string;
  principalRoles: string[];
  resourceId: string;
  resourceKind: string;
  action: string;
  decision: 'ALLOW' | 'DENY';
  effectiveDerivedRoles?: string[];
  requestContext?: Record<string, any>;
  ipAddress?: string;
}

/**
 * Audit Logger
 */
export class AuditLogger {
  private logPath: string;
  private enabled: boolean;

  constructor() {
    this.enabled = appConfig.audit.enabled;
    this.logPath = appConfig.audit.logPath;

    if (this.enabled) {
      this.ensureLogDirectory();
    }
  }

  /**
   * Ensure log directory exists
   */
  private ensureLogDirectory(): void {
    const dir = path.dirname(this.logPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  /**
   * Log an authorization decision
   */
  async logAuthorizationDecision(
    principal: Principal,
    resource: Resource,
    action: string,
    allowed: boolean,
    effectiveDerivedRoles?: string[],
    requestContext?: Record<string, any>
  ): Promise<void> {
    if (!this.enabled) {
      return;
    }

    const entry: AuditLogEntry = {
      timestamp: new Date().toISOString(),
      principalId: principal.id,
      principalRoles: principal.roles,
      resourceId: resource.id,
      resourceKind: resource.kind,
      action,
      decision: allowed ? 'ALLOW' : 'DENY',
      effectiveDerivedRoles,
      requestContext,
      ipAddress: principal.attr.ip_address,
    };

    await this.writeLog(entry);
  }

  /**
   * Write log entry to file
   */
  private async writeLog(entry: AuditLogEntry): Promise<void> {
    try {
      const logLine = JSON.stringify(entry) + '\n';
      const logFile = this.getLogFileName();

      fs.appendFileSync(logFile, logLine, 'utf8');
    } catch (error) {
      console.error('Failed to write audit log:', error);
    }
  }

  /**
   * Get log file name with date rotation
   */
  private getLogFileName(): string {
    const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    return `${this.logPath}/audit-${date}.log`;
  }

  /**
   * Query audit logs (basic implementation)
   */
  async queryLogs(filters: {
    principalId?: string;
    resourceId?: string;
    action?: string;
    decision?: 'ALLOW' | 'DENY';
    startDate?: Date;
    endDate?: Date;
  }): Promise<AuditLogEntry[]> {
    const logs: AuditLogEntry[] = [];

    try {
      const logFiles = this.getLogFiles(filters.startDate, filters.endDate);

      for (const file of logFiles) {
        const content = fs.readFileSync(file, 'utf8');
        const lines = content.split('\n').filter((line) => line.trim());

        for (const line of lines) {
          const entry: AuditLogEntry = JSON.parse(line);

          if (this.matchesFilters(entry, filters)) {
            logs.push(entry);
          }
        }
      }
    } catch (error) {
      console.error('Failed to query audit logs:', error);
    }

    return logs;
  }

  /**
   * Get log files within date range
   */
  private getLogFiles(_startDate?: Date, _endDate?: Date): string[] {
    const dir = path.dirname(this.logPath);
    const files: string[] = [];

    try {
      const allFiles = fs.readdirSync(dir);

      for (const file of allFiles) {
        if (!file.startsWith('audit-') || !file.endsWith('.log')) {
          continue;
        }

        const filePath = path.join(dir, file);
        files.push(filePath);
      }
    } catch (error) {
      console.error('Failed to read log directory:', error);
    }

    return files;
  }

  /**
   * Check if log entry matches filters
   */
  private matchesFilters(entry: AuditLogEntry, filters: any): boolean {
    if (filters.principalId && entry.principalId !== filters.principalId) {
      return false;
    }

    if (filters.resourceId && entry.resourceId !== filters.resourceId) {
      return false;
    }

    if (filters.action && entry.action !== filters.action) {
      return false;
    }

    if (filters.decision && entry.decision !== filters.decision) {
      return false;
    }

    if (filters.startDate && new Date(entry.timestamp) < filters.startDate) {
      return false;
    }

    if (filters.endDate && new Date(entry.timestamp) > filters.endDate) {
      return false;
    }

    return true;
  }
}

// Export singleton instance
export const auditLogger = new AuditLogger();
