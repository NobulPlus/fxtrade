# FX Trading App Backend

This is the backend for an FX Trading App where users can register, verify their email, fund their wallets in NGN (or other currencies), and trade/convert currencies using real-time FX rates.

## Tech Stack
- **Framework**: NestJS
- **Language**: TypeScript
- **Database**: PostgreSQL (via TypeORM)
- **Authentication**: JWT & NodeMailer (using Ethereal mock SMTP)
- **Caching**: `@nestjs/cache-manager` for external FX Rates caching
- **Concurrency**: DB pessimistic row-locking (`SELECT ... FOR UPDATE`) to prevent double-spending and race conditions.

## Setup Instructions

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Environment Variables**
   Copy the sample environment file and configure your credentials if necessary:
   ```bash
   cp .env.sample .env
   ```

3. **Database Setup**
   Start the provided PostgreSQL container via Docker:
   ```bash
   docker-compose up -d
   ```
   The application uses TypeORM with `synchronize: true` for development convenience. This automatically creates the tables in the `fx_trading_db` on startup based on the `.env` configuration.

4. **Start the Application**
   ```bash
   npm run start:dev
   ```

5. **API Documentation (Swagger & Postman)**
   The application exposes a Swagger UI for exploring the API.
   Visit `http://localhost:3000/api` after starting the server.

   For **Postman**, you can view and import the complete collection here:
   [**👉 View Postman Documentation Here**](https://documenter.getpostman.com/view/16995065/2sBXihpCMg)

## Key Assumptions & Architectural Decisions
- **Wallet Model**: Separated wallets per user per currency. Allows multiple independent balances (e.g. NGN, USD, GBP wallets under one user).
- **Exchange Rates**: Uses a public API (`exchangerate-api.com`). Rates are fetched using a base of `USD` and mathematically derived for other pairs. The rates are cached in memory for 1 hour to prevent API rate limiting.
- **Race conditions**: The `WalletsService` utilizes TypeORM QueryRunner to lock rows (`pessimistic_write`) across both the source and destination wallets. To prevent deadlocks, locked wallets are sorted alphabetically by currency prior to querying.
- **Emails**: For OTP emails, `nodemailer` utilizes an auto-generated Ethereal email test account. The logs print the Ethereal "Preview URL" where you can conveniently view the generated mock email containing the OTP inline on your terminal.

## Key API Endpoints
- `POST /auth/register` - Register user and send OTP.
- `POST /auth/verify` - Verify OTP.
- `POST /auth/login` - Authenticate and return JWT token.
- `GET /wallet` - Get user wallet balances by currency.
- `POST /wallet/fund` - Fund wallet in any currency.
- `POST /wallet/convert` - Convert/trade between currencies using real-time rates.
- `POST /wallet/trade` - Same underlying mechanic as convert.
- `GET /fx/rates` - Get current exchange rates.
- `GET /transactions` - View transaction history.
