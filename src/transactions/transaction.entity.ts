import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn } from 'typeorm';

export enum TransactionType {
  FUND = 'FUND',
  CONVERSION = 'CONVERSION',
  TRANSFER = 'TRANSFER',
}

export enum TransactionStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

@Entity('transactions')
export class Transaction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  userId: string;

  @Column({
    type: 'enum',
    enum: TransactionType,
  })
  type: TransactionType;

  @Column({ type: 'decimal', precision: 18, scale: 4, nullable: true })
  fromAmount: number;

  @Column({ nullable: true })
  fromCurrency: string;

  @Column({ type: 'decimal', precision: 18, scale: 4 })
  toAmount: number;

  @Column()
  toCurrency: string;

  @Column({ type: 'decimal', precision: 18, scale: 6, nullable: true })
  exchangeRate: number;

  @Column({
    type: 'enum',
    enum: TransactionStatus,
    default: TransactionStatus.PENDING,
  })
  status: TransactionStatus;

  @CreateDateColumn()
  timestamp: Date;
}
