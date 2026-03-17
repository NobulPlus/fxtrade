import { Injectable, Logger, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class FxService {
  private readonly logger = new Logger(FxService.name);
  private apiUrl: string;

  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private httpService: HttpService,
    private configService: ConfigService,
  ) {
    this.apiUrl = this.configService.get<string>('EXCHANGE_RATE_API_URL', 'https://api.exchangerate-api.com/v4/latest');
  }

  async getRates(baseCurrency: string = 'USD'): Promise<Record<string, number>> {
    const cacheKey = `rates_${baseCurrency}`;
    const cachedRates = await this.cacheManager.get<Record<string, number>>(cacheKey);
    
    if (cachedRates) {
      return cachedRates;
    }

    try {
      const response = await firstValueFrom(this.httpService.get(`${this.apiUrl}/${baseCurrency}`));
      const rates = (response as any).data.rates;
      
      // Store in cache
      await this.cacheManager.set(cacheKey, rates);
      return rates;
    } catch (error) {
      this.logger.error(`Failed to fetch FX rates: ${error.message}`);
      // Fallback rates if API fails
      return {
        USD: 1,
        EUR: 0.95,
        GBP: 0.8,
        NGN: 1530,
      };
    }
  }

  async convert(amount: number, fromCurrency: string, toCurrency: string): Promise<{ convertedAmount: number, rate: number }> {
    if (fromCurrency === toCurrency) {
      return { convertedAmount: amount, rate: 1 };
    }

    const rates = await this.getRates('USD'); // Use USD as base
    
    const fromRate = rates[fromCurrency];
    const toRate = rates[toCurrency];

    if (!fromRate || !toRate) {
      throw new Error(`Unsupported currency pair: ${fromCurrency} to ${toCurrency}`);
    }

    // Convert via USD
    const amountInUsd = amount / fromRate;
    const convertedAmount = amountInUsd * toRate;
    const rate = toRate / fromRate;

    return { convertedAmount, rate };
  }
}
