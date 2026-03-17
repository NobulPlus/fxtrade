import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { FxService } from './fx.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('fx')
export class FxController {
  constructor(private readonly fxService: FxService) {}

  @Get('rates')
  async getRates(@Query('base') base: string = 'USD') {
    const rates = await this.fxService.getRates(base);
    return { base, rates };
  }
}
