import { Injectable, UnauthorizedException, BadRequestException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';
import * as nodemailer from 'nodemailer';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private transporter: nodemailer.Transporter;

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
  ) {
    // For development, using Ethereal Email which is a fake SMTP service
    nodemailer.createTestAccount().then((account) => {
      this.transporter = nodemailer.createTransport({
        host: account.smtp.host,
        port: account.smtp.port,
        secure: account.smtp.secure,
        auth: {
          user: account.user,
          pass: account.pass,
        },
      });
      this.logger.log(`Ethereal email test account created. (auth init)`);
    }).catch(err => {
      this.logger.error('Failed to create test email account', err);
    });
  }

  async register(registerDto: RegisterDto) {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(registerDto.password, salt);
    
    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiresAt = new Date();
    otpExpiresAt.setMinutes(otpExpiresAt.getMinutes() + 15); // expire in 15 mins

    const user = await this.usersService.create({
      email: registerDto.email,
      passwordHash,
      verificationOtp: otp,
      otpExpiresAt,
      isVerified: false,
    });

    await this.sendOtpEmail(user.email, otp);

    return { message: 'Registration successful. Please check your email for the OTP.' };
  }

  async verifyOtp(verifyOtpDto: VerifyOtpDto) {
    const user = await this.usersService.findByEmail(verifyOtpDto.email);
    if (!user) {
      throw new BadRequestException('Invalid email or OTP');
    }
    
    if (user.isVerified) {
      throw new BadRequestException('User is already verified');
    }

    if (user.verificationOtp !== verifyOtpDto.otp || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired OTP');
    }

    user.isVerified = true;
    user.verificationOtp = null;
    user.otpExpiresAt = null;
    await this.usersService.save(user);

    return { message: 'Email verified successfully. You can now login.' };
  }

  async login(loginDto: LoginDto) {
    const user = await this.usersService.findByEmail(loginDto.email);
    
    if (!user || !(await bcrypt.compare(loginDto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isVerified) {
      throw new UnauthorizedException('Please verify your email first');
    }

    const payload = { email: user.email, sub: user.id };
    return {
      access_token: this.jwtService.sign(payload),
    };
  }

  private async sendOtpEmail(email: string, otp: string) {
    if (!this.transporter) return;
    
    const info = await this.transporter.sendMail({
      from: '"FX Trading App" <noreply@fxtrading.app>',
      to: email,
      subject: 'Verify your email',
      text: `Your OTP for registration is: ${otp}`,
      html: `<b>Your OTP for registration is: ${otp}</b>`,
    });
    
    this.logger.log(`OTP Email sent! Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
  }
}
