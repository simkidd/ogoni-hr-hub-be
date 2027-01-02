import {
  Body,
  Controller,
  Get,
  HttpCode,
  Logger,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { CookieOptions, Request, Response } from "express";
import type { AuthUser } from "../../common/types/auth-user.type";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { AuthService } from "./auth.service";
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
} from "./dto/auth.dto";
import { PasswordResetService } from "./password-reset.service";

const COOKIE = "refresh_token";
const SESSION_COOKIE = "session";
const options = (): CookieOptions => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/api/v1/auth",
});
/** Read by the frontend's proxy.ts. Lax, so links from emails and other sites still open signed in. */
const sessionOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  domain: process.env.COOKIE_DOMAIN || undefined,
});

@ApiTags("auth")
@Throttle({ default: { limit: 10, ttl: 60_000 } })
@Controller("auth")
export class AuthController {
  private readonly logger = new Logger("Auth");

  constructor(
    private readonly auth: AuthService,
    private readonly passwords: PasswordResetService,
  ) {}

  @Public()
  @Post("register")
  @ResponseMessage("Account created.")
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.send(res, await this.auth.register(dto));
  }

  @Public()
  @Post("login")
  @HttpCode(200)
  @ResponseMessage("Logged in.")
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.send(res, await this.auth.login(dto));
  }

  @Public()
  @Post("staff/login")
  @HttpCode(200)
  @ResponseMessage("Logged in.")
  async staffLogin(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.send(res, await this.auth.staffLogin(dto));
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("forgot-password")
  @HttpCode(200)
  @ResponseMessage("If this email has an account, a link is on its way.")
  forgotPassword(@Body() { email }: ForgotPasswordDto) {
    // Not awaited: the time it takes would show whether the email has an account.
    void this.passwords
      .request(email)
      .catch((error: Error) =>
        this.logger.error(`No password email sent. ${error.message}`),
      );
  }

  @Public()
  @Post("reset-password")
  @HttpCode(200)
  @ResponseMessage("Password changed.")
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.passwords.reset(dto);
    this.clear(res);
  }

  @Public()
  // Runs on every page load, and people sharing a connection share the limit. Tokens are too long to guess.
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Post("refresh")
  @HttpCode(200)
  @ResponseMessage("Session refreshed.")
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      return this.send(res, await this.auth.refresh(req.cookies?.[COOKIE]));
    } catch (error) {
      // Otherwise the frontend would keep treating this browser as signed in.
      if (error instanceof UnauthorizedException) this.clear(res);
      throw error;
    }
  }

  @Public()
  @Post("logout")
  @HttpCode(200)
  @ResponseMessage("Logged out.")
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.[COOKIE]);
    this.clear(res);
  }

  // Not a password check, so it gets the same limit as the rest of the API.
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @ApiBearerAuth()
  @Get("me")
  @ResponseMessage("Current user retrieved.")
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user);
  }

  private send(
    res: Response,
    t: {
      accessToken: string;
      refreshToken: string;
      sessionToken: string;
      expiresAt: Date;
    },
  ) {
    res.cookie(COOKIE, t.refreshToken, { ...options(), expires: t.expiresAt });
    res.cookie(SESSION_COOKIE, t.sessionToken, {
      ...sessionOptions(),
      expires: t.expiresAt,
    });
    return { accessToken: t.accessToken };
  }

  private clear(res: Response) {
    res.clearCookie(COOKIE, options());
    res.clearCookie(SESSION_COOKIE, sessionOptions());
  }
}
