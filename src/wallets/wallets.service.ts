import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Wallet } from './wallet.entity';
import { Transaction, TransactionType, TransactionStatus } from '../transactions/transaction.entity';
import { FxService } from '../fx/fx.service';
import { FundWalletDto } from './dto/fund-wallet.dto';
import { ConvertDto } from './dto/convert.dto';

@Injectable()
export class WalletsService {
  constructor(
    @InjectRepository(Wallet)
    private walletsRepository: Repository<Wallet>,
    @InjectRepository(Transaction)
    private transactionsRepository: Repository<Transaction>,
    private fxService: FxService,
    private dataSource: DataSource,
  ) {}

  async getBalances(userId: string): Promise<Wallet[]> {
    return this.walletsRepository.find({ where: { userId } });
  }

  async getTransactionHistory(userId: string): Promise<Transaction[]> {
    return this.transactionsRepository.find({ 
      where: { userId }, 
      order: { timestamp: 'DESC' } 
    });
  }

  async fundWallet(userId: string, fundWalletDto: FundWalletDto): Promise<Wallet> {
    const { currency, amount } = fundWalletDto;

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      let wallet = await queryRunner.manager.findOne(Wallet, {
        where: { userId, currency },
        lock: { mode: 'pessimistic_write' },
      });

      if (!wallet) {
        wallet = queryRunner.manager.create(Wallet, {
          userId,
          currency,
          balance: 0,
        });
      }

      wallet.balance = Number(wallet.balance) + Number(amount);
      await queryRunner.manager.save(wallet);

      const transaction = queryRunner.manager.create(Transaction, {
        userId,
        type: TransactionType.FUND,
        toAmount: amount,
        toCurrency: currency,
        status: TransactionStatus.COMPLETED,
      });
      await queryRunner.manager.save(transaction);

      await queryRunner.commitTransaction();
      return wallet;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async convertOrTrade(userId: string, convertDto: ConvertDto): Promise<{ message: string, fromWallet: Wallet, toWallet: Wallet }> {
    const { fromCurrency, toCurrency, amount } = convertDto;

    if (fromCurrency === toCurrency) {
      throw new BadRequestException('Cannot convert to the same currency');
    }

    const { convertedAmount, rate } = await this.fxService.convert(amount, fromCurrency, toCurrency);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Always lock in a consistent order to prevent deadlocks (e.g., alphabetical by currency)
      const currencies = [fromCurrency, toCurrency].sort();
      
      const walletsData = await queryRunner.manager.find(Wallet, {
        where: [
          { userId, currency: currencies[0] },
          { userId, currency: currencies[1] }
        ],
        lock: { mode: 'pessimistic_write' },
      });

      let fromWallet = walletsData.find(w => w.currency === fromCurrency);
      let toWallet = walletsData.find(w => w.currency === toCurrency);

      if (!fromWallet || Number(fromWallet.balance) < amount) {
        throw new BadRequestException(`Insufficient balance in ${fromCurrency} wallet`);
      }

      if (!toWallet) {
        toWallet = queryRunner.manager.create(Wallet, {
          userId,
          currency: toCurrency,
          balance: 0,
        });
      }

      fromWallet.balance = Number(fromWallet.balance) - Number(amount);
      toWallet.balance = Number(toWallet.balance) + Number(convertedAmount);

      await queryRunner.manager.save(fromWallet);
      await queryRunner.manager.save(toWallet);

      const transaction = queryRunner.manager.create(Transaction, {
        userId,
        type: TransactionType.CONVERSION,
        fromAmount: amount,
        fromCurrency,
        toAmount: convertedAmount,
        toCurrency,
        exchangeRate: rate,
        status: TransactionStatus.COMPLETED,
      });
      await queryRunner.manager.save(transaction);

      await queryRunner.commitTransaction();
      return { 
        message: 'Conversion successful', 
        fromWallet, 
        toWallet 
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
