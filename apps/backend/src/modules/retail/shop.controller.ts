import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Req,
  Res,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import type { Request, Response } from 'express';
import { ShopService } from './shop.service';
import { ShopAuthGuard, ShopScannerGuard } from './shop.guards';
const parse = (schema: z.ZodType, b: unknown) => {
  const r = schema.safeParse(b);
  if (!r.success) throw new BadRequestException(r.error.flatten());
  return r.data as any;
};
const registration = z.object({
  shopName: z.string().trim().min(1).max(120),
  ownerName: z.string().trim().min(1).max(120),
  email: z.string().email().max(254),
  password: z.string().min(10).max(128),
  signupCode: z.string().min(1).max(100),
});
const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});
const prod = z.object({
  name: z.string().trim().min(1).max(200),
  sku: z.string().max(100).nullable().optional(),
  barcode: z.string().max(100).nullable().optional(),
  category: z.string().max(100).nullable().optional(),
  price: z.coerce.number().finite().nonnegative(),
  stock: z.coerce.number().finite().nonnegative().optional(),
  taxConfig: z.unknown().optional(),
  active: z.boolean().optional(),
});
@Controller('v1/shop')
export class ShopController {
  constructor(private readonly shop: ShopService) {}
  private setCookie(res: Response, name: string, token: string) {
    res.cookie(name, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure:
        process.env.NODE_ENV === 'production' ||
        process.env.COOKIE_SECURE === 'true',
      path: '/api/v1/shop',
      maxAge: name === 'shop_session' ? 30 * 86400000 : 12 * 3600000,
    });
  }
  private clear(res: Response, name: string) {
    res.clearCookie(name, {
      httpOnly: true,
      sameSite: 'lax',
      secure:
        process.env.NODE_ENV === 'production' ||
        process.env.COOKIE_SECURE === 'true',
      path: '/api/v1/shop',
    });
  }
  @Post('auth/register')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async register(
    @Body() raw: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    const v = await this.shop.register(parse(registration, raw));
    this.setCookie(res, 'shop_session', v.token);
    return { account: v.account, user: v.user };
  }
  @Post('auth/login')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async login(@Body() raw: unknown, @Res({ passthrough: true }) res: Response) {
    const v = await this.shop.login(parse(loginSchema, raw));
    this.setCookie(res, 'shop_session', v.token);
    return { account: v.account, user: v.user };
  }
  @UseGuards(ShopAuthGuard) @Get('auth/me') async me(@Req() req: Request) {
    const u = (req as any).shopUser;
    return {
      account: await (this.shop as any).prisma.shopAccount.findUnique({
        where: { id: u.shopId },
      }),
      user: { id: u.id, name: u.name, email: u.email, shopId: u.shopId },
    };
  }
  @Post('auth/logout') async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.shop.logout(req.cookies?.shop_session);
    this.clear(res, 'shop_session');
    return { ok: true };
  }
  @UseGuards(ShopAuthGuard) @Get('settings') settings(@Req() r: Request) {
    return this.shop.settings((r as any).shopUser.shopId);
  }
  @UseGuards(ShopAuthGuard) @Patch('settings') updateSettings(
    @Req() r: Request,
    @Body() raw: unknown,
  ) {
    const settings = z
      .object({
        country: z
          .string()
          .regex(/^[A-Za-z]{2}$/)
          .transform((v) => v.toUpperCase())
          .optional(),
        currency: z
          .string()
          .regex(/^[A-Za-z]{3}$/)
          .transform((v) => v.toUpperCase())
          .optional(),
        timezone: z.string().min(1).max(100).optional(),
        taxRatePercent: z.coerce.number().finite().min(0).max(100).optional(),
      })
      .strict();
    return this.shop.updateSettings(
      (r as any).shopUser.shopId,
      parse(settings, raw),
    );
  }
  @UseGuards(ShopAuthGuard) @Get('products') products(
    @Req() r: Request,
    @Query('q') q?: string,
  ) {
    return this.shop.productList((r as any).shopUser.shopId, q);
  }
  @UseGuards(ShopAuthGuard) @Post('products') createProduct(
    @Req() r: Request,
    @Body() b: unknown,
  ) {
    return this.shop.createProduct((r as any).shopUser.shopId, parse(prod, b));
  }
  @UseGuards(ShopAuthGuard) @Patch('products/:id') updateProduct(
    @Req() r: Request,
    @Param('id') id: string,
    @Body() b: unknown,
  ) {
    return this.shop.updateProduct(
      (r as any).shopUser.shopId,
      id,
      parse(prod.partial(), b),
    );
  }
  @UseGuards(ShopAuthGuard) @Post('tills') createTill(
    @Req() r: Request,
    @Body() b: any,
  ) {
    return this.shop.createTill(
      (r as any).shopUser.shopId,
      String(b?.name ?? 'Till').slice(0, 100),
    );
  }
  @UseGuards(ShopAuthGuard) @Get('tills/:id/cart') cart(
    @Req() r: Request,
    @Param('id') id: string,
  ) {
    return this.shop.getCart((r as any).shopUser.shopId, id);
  }
  @UseGuards(ShopAuthGuard) @Post('tills/:id/pairings') pairing(
    @Req() r: Request,
    @Param('id') id: string,
  ) {
    return this.shop.pairing((r as any).shopUser.shopId, id);
  }
  @UseGuards(ShopAuthGuard) @Post('tills/:id/checkout') checkout(
    @Req() r: Request,
    @Param('id') id: string,
    @Body() b: any,
  ) {
    return this.shop.checkout((r as any).shopUser.shopId, id, b?.paymentMethod);
  }
  @UseGuards(ShopAuthGuard) @Get('sales') sales(@Req() r: Request) {
    return this.shop.sales((r as any).shopUser.shopId);
  }
  @Post('pairings/claim')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async claim(@Body() b: any, @Res({ passthrough: true }) res: Response) {
    if (typeof b?.code !== 'string' || b.code.length > 100)
      throw new BadRequestException();
    const v = await this.shop.claim(b.code);
    this.setCookie(res, 'shop_scanner', v.token);
    return v.result;
  }
  @UseGuards(ShopScannerGuard) @Get('scanner/me') scannerMe(@Req() r: Request) {
    return (r as any).shopScanner;
  }
  @UseGuards(ShopScannerGuard) @Get('scanner/products') scannerProducts(
    @Req() r: Request,
    @Query('q') q?: string,
  ) {
    return this.shop.scannerProducts((r as any).shopScannerToken, q);
  }
  @UseGuards(ShopScannerGuard) @Post('scan/events') scan(
    @Req() r: Request,
    @Body() b: any,
  ) {
    if (typeof b?.eventId !== 'string' || !b.eventId || b.eventId.length > 128)
      throw new BadRequestException('Invalid eventId');
    return this.shop.scan((r as any).shopScannerToken, b.eventId, {
      code: b.code,
      productId: b.productId,
    });
  }
  @Post('scanner/logout') async scannerLogout(
    @Req() r: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.shop.logoutScanner(r.cookies?.shop_scanner);
    this.clear(res, 'shop_scanner');
    return { ok: true };
  }
}
