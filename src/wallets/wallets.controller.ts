import { Controller, Get, Post, Body, UseGuards, Request } from '@nestjs/common';
import { WalletsService } from './wallets.service';
import { FundWalletDto } from './dto/fund-wallet.dto';
import { ConvertDto } from './dto/convert.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller()
export class WalletsController {
  constructor(private readonly walletsService: WalletsService) {}

  @Get('wallet')
  getBalances(@Request() req: any) {
    return this.walletsService.getBalances(req.user.userId);
  }

  @Post('wallet/fund')
  fundWallet(@Request() req: any, @Body() fundWalletDto: FundWalletDto) {
    return this.walletsService.fundWallet(req.user.userId, fundWalletDto);
  }

  @Post('wallet/convert')
  convert(@Request() req: any, @Body() convertDto: ConvertDto) {
    return this.walletsService.convertOrTrade(req.user.userId, convertDto);
  }

  @Post('wallet/trade')
  trade(@Request() req: any, @Body() convertDto: ConvertDto) {
    return this.walletsService.convertOrTrade(req.user.userId, convertDto);
  }

  @Get('transactions')
  getTransactions(@Request() req: any) {
    return this.walletsService.getTransactionHistory(req.user.userId);
  }
}
