import { Injectable, Logger } from "@nestjs/common";

@Injectable()
export class CacheFallbackService {
  private readonly logger = new Logger(CacheFallbackService.name);
  private cache: Map<string, { data: unknown; timestamp: number }> = new Map();

  async getCachedData<T>(key: string, cacheTimeout: number): Promise<T | null> {
    const cached = this.cache.get(key);
    if(!cached){
      return null;
    }

    const isExpired = (Date.now() - cached.timestamp) > cacheTimeout;
    if (isExpired) {
      this.logger.log(`Cache expired for key: ${key}`);
      this.cache.delete(key);
      return null;
    }

    this.logger.log(`Cache hit for key: ${key}`);
    return cached.data as T;
  
  }

  setCachedData<T>(key: string, data: T): void {
    this.cache.set(key, { data, timestamp: Date.now() });
    this.logger.log(`Cache set for key: ${key}`);
  }
  

 createCacheFallback<T>(
    key: string,
    defaultData: T,
    timeout: number = 300000,
  ): () => Promise<T> {
    return async (): Promise<T> => {
      const cached = await this.getCachedData<T>(key, timeout);

      if (cached) {
        this.logger.log(`Using cached data for ${key}`);
        return cached;
      }

      this.logger.warn(`No cached data available for ${key}, using default`);

      return defaultData;
    };
  }
}
//cache in memory 
// poderia ser redis, memcached, etc.
// mais nao precisa ser persistente, apenas para fallback