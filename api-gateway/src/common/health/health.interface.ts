export interface ServiceHealth {
  name: string;
  url: string;
  status: 'HEALTHY' | 'UNHEALTHY' | 'DEGRADED';
  responseTime: number;
  lastChecked: Date;
  error?: Error;
}
