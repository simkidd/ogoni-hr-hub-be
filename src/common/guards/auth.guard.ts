import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { IS_PUBLIC } from "../decorators/public.decorator";
import { ROLES_KEY } from "../decorators/roles.decorator";
import { PrismaService } from "../../modules/prisma/prisma.service";

/** Global guard. Every route needs a token unless marked @Public(). Roles are read from the database, never from the client. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly db: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets))
      return true;
    const req = ctx.switchToHttp().getRequest();
    const [type, token] = String(req.headers.authorization ?? "").split(" ");
    if (type !== "Bearer" || !token)
      throw new UnauthorizedException("Log in to continue.");
    let sub: string;
    try {
      ({ sub } = await this.jwt.verifyAsync<{ sub: string }>(token));
    } catch {
      throw new UnauthorizedException(
        "Your session has expired. Log in again.",
      );
    }
    const user = await this.db.user.findUnique({
      where: { id: sub },
      include: { roles: { include: { role: true } } },
    });
    if (!user || user.status !== "ACTIVE")
      throw new UnauthorizedException("This account is not active.");
    const roles = user.roles.map((r) => r.role.name);
    req.user = { id: user.id, roles };
    const needed = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      targets,
    );
    if (needed && !needed.some((r) => roles.includes(r)))
      throw new ForbiddenException("You do not have access to this.");
    return true;
  }
}
