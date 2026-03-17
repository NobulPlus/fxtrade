import { IsString, IsNumber, Min } from 'class-validator';

export class ConvertDto {
  @IsString()
  fromCurrency: string;

  @IsString()
  toCurrency: string;

  @IsNumber()
  @Min(1)
  amount: number;
}
