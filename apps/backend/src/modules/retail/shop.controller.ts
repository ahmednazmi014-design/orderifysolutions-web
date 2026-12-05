import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  ForbiddenException,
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
const prod = z
  .object({
    name: z.string().trim().min(1).max(200),
    sku: z.string().max(100).nullable().optional(),
    barcode: z.string().max(100).nullable().optional(),
    category: z.string().max(100).nullable().optional(),
    price: z.coerce.number().finite().nonnegative(),
    stock: z.coerce.number().finite().nonnegative().optional(),
    taxConfig: z.unknown().optional(),
    active: z.boolean().optional(),
  })
  .strict();
const contactSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    phone: z.string().max(40).optional(),
    email: z.string().email().max(254).optional(),
    notes: z.string().max(1000).optional(),
  })
  .strict();
const khataEntrySchema = z
  .object({
    customerId: z.string().min(1),
    amount: z.coerce.number().finite().positive().max(100000000),
    note: z.string().trim().max(500).optional(),
    saleId: z.string().min(1).optional(),
    clientRequestId: z.string().max(128).optional(),
  })
  .strict();
const purchaseSchema = z
  .object({
    supplierId: z.string().optional(),
    reference: z.string().max(120).optional(),
    items: z
      .array(
        z.object({
          productId: z.string().min(1),
          quantity: z.coerce.number().positive().max(100000),
          unitCost: z.coerce.number().nonnegative().max(100000000),
        }),
      )
      .min(1)
      .max(500),
  })
  .strict();
const adjustmentSchema = z
  .object({
    productId: z.string().min(1),
    quantityDelta: z.coerce
      .number()
      .finite()
      .refine((v) => v !== 0),
    reason: z.string().trim().min(1).max(100),
    note: z.string().max(500).optional(),
  })
  .strict();
const returnSchema = z
  .object({
    reason: z.string().max(500).optional(),
    refundMethod: z.enum(['CASH', 'CARD', 'OTHER']),
    items: z
      .array(
        z.object({
          saleItemId: z.string().min(1),
          quantity: z.coerce.number().int().positive(),
        }),
      )
      .min(1)
      .max(500),
  })
  .strict();
const staffSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.string().email().max(254),
    password: z.string().min(10).max(128),
    role: z.enum(['STAFF', 'CASHIER', 'MANAGER']).optional(),
  })
  .strict();
const cashSchema = z
  .object({ cash: z.coerce.number().finite().nonnegative().max(100000000) })
  .strict();
const cartSchema = z
  .object({
    productId: z.string().min(1),
    quantity: z.coerce.number().int().positive().max(9999),
  })
  .strict();
@Controller('v1/shop')
export class ShopController {
  constructor(private readonly shop: ShopService) {}
  private requireManager(r: Request) {
    const role = (r as any).shopUser?.role;
    if (role !== 'OWNER' && role !== 'MANAGER') throw new ForbiddenException();
  }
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
      user: {
        id: u.id,
        name: u.name,
        email: u.email,
        shopId: u.shopId,
        role: u.role,
      },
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
    this.requireManager(r);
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
    this.requireManager(r);
    return this.shop.createProduct((r as any).shopUser.shopId, parse(prod, b));
  }
  @UseGuards(ShopAuthGuard) @Patch('products/:id') updateProduct(
    @Req() r: Request,
    @Param('id') id: string,
    @Body() b: unknown,
  ) {
    this.requireManager(r);
    return this.shop.updateProduct(
      (r as any).shopUser.shopId,
      id,
      parse(prod.omit({ stock: true }).partial(), b),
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
    const v = parse(
      z
        .object({
          paymentMethod: z.enum(['CASH', 'CARD', 'OTHER', 'KHATA']),
          customerId: z.string().optional(),
        })
        .strict(),
      b,
    );
    return this.shop.checkout(
      (r as any).shopUser.shopId,
      id,
      v.paymentMethod,
      v.customerId,
    );
  }
  @UseGuards(ShopAuthGuard) @Get('sales') sales(@Req() r: Request) {
    return this.shop.sales((r as any).shopUser.shopId);
  }
  @UseGuards(ShopAuthGuard) @Get('customers') customers(@Req() r: Request) {
    return this.shop.customers((r as any).shopUser.shopId);
  }
  @UseGuards(ShopAuthGuard) @Post('customers') createCustomer(
    @Req() r: Request,
    @Body() b: unknown,
  ) {
    return this.shop.createCustomer(
      (r as any).shopUser.shopId,
      parse(contactSchema, b),
    );
  }
  @UseGuards(ShopAuthGuard) @Get('khata') khata(@Req() r: Request) {
    return this.shop.khata((r as any).shopUser.shopId);
  }
  @UseGuards(ShopAuthGuard) @Post('khata/credit') khataCredit(
    @Req() r: Request,
    @Body() b: unknown,
  ) {
    const v = parse(khataEntrySchema, b);
    return this.shop.addKhataEntry(
      (r as any).shopUser.shopId,
      v.customerId,
      v.amount,
      'CREDIT',
      v.note,
      v.saleId,
      v.clientRequestId,
    );
  }
  @UseGuards(ShopAuthGuard) @Post('khata/payment') khataPayment(
    @Req() r: Request,
    @Body() b: unknown,
  ) {
    const v = parse(khataEntrySchema, b);
    return this.shop.addKhataEntry(
      (r as any).shopUser.shopId,
      v.customerId,
      v.amount,
      'PAYMENT',
      v.note,
      undefined,
      v.clientRequestId,
    );
  }
  @UseGuards(ShopAuthGuard) @Get('suppliers') suppliers(@Req() r: Request) {
    return this.shop.suppliers((r as any).shopUser.shopId);
  }
  @UseGuards(ShopAuthGuard) @Post('suppliers') createSupplier(
    @Req() r: Request,
    @Body() b: unknown,
  ) {
    this.requireManager(r);
    return this.shop.createSupplier(
      (r as any).shopUser.shopId,
      parse(contactSchema, b),
    );
  }
  @UseGuards(ShopAuthGuard) @Post('purchases') purchase(
    @Req() r: Request,
    @Body() b: unknown,
  ) {
    this.requireManager(r);
    return this.shop.purchase(
      (r as any).shopUser.shopId,
      parse(purchaseSchema, b),
    );
  }
  @UseGuards(ShopAuthGuard) @Get('purchases') purchases(@Req() r: Request) {
    return this.shop.purchases((r as any).shopUser.shopId);
  }
  @UseGuards(ShopAuthGuard) @Get('inventory/movements') movements(
    @Req() r: Request,
  ) {
    return this.shop.movements((r as any).shopUser.shopId);
  }
  @UseGuards(ShopAuthGuard) @Post('inventory/adjustments') adjustment(
    @Req() r: Request,
    @Body() b: unknown,
  ) {
    this.requireManager(r);
    const v = parse(adjustmentSchema, b);
    return this.shop.adjustStock(
      (r as any).shopUser.shopId,
      v.productId,
      v.quantityDelta,
      v.reason,
      v.note,
    );
  }
  @UseGuards(ShopAuthGuard) @Post('sales/:id/returns') returnSale(
    @Req() r: Request,
    @Param('id') id: string,
    @Body() b: unknown,
  ) {
    return this.shop.returnSale(
      (r as any).shopUser.shopId,
      id,
      parse(returnSchema, b),
    );
  }
  @UseGuards(ShopAuthGuard) @Get('reports/summary') report(
    @Req() r: Request,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.shop.report(
      (r as any).shopUser.shopId,
      from ? new Date(from) : undefined,
      to ? new Date(to) : undefined,
    );
  }
  @UseGuards(ShopAuthGuard) @Get('staff') staff(@Req() r: Request) {
    if ((r as any).shopUser.role !== 'OWNER') throw new ForbiddenException();
    return this.shop.staff((r as any).shopUser.shopId);
  }
  @UseGuards(ShopAuthGuard) @Post('staff') createStaff(
    @Req() r: Request,
    @Body() b: unknown,
  ) {
    if ((r as any).shopUser.role !== 'OWNER') throw new ForbiddenException();
    return this.shop.createStaff(
      (r as any).shopUser.shopId,
      parse(staffSchema, b),
    );
  }
  @UseGuards(ShopAuthGuard) @Post('tills/:id/shifts/open') openShift(
    @Req() r: Request,
    @Param('id') id: string,
    @Body() b: unknown,
  ) {
    return this.shop.openShift(
      (r as any).shopUser.shopId,
      id,
      (r as any).shopUser.id,
      parse(cashSchema, b).cash,
    );
  }
  @UseGuards(ShopAuthGuard) @Get('shifts') shifts(@Req() r: Request) {
    return this.shop.shifts((r as any).shopUser.shopId);
  }
  @UseGuards(ShopAuthGuard) @Post('shifts/:id/close') closeShift(
    @Req() r: Request,
    @Param('id') id: string,
    @Body() b: unknown,
  ) {
    return this.shop.closeShift(
      (r as any).shopUser.shopId,
      id,
      (r as any).shopUser.id,
      parse(cashSchema, b).cash,
    );
  }
  @UseGuards(ShopAuthGuard) @Post('tills/:id/cart/items') addCart(
    @Req() r: Request,
    @Param('id') id: string,
    @Body() b: unknown,
  ) {
    const v = parse(cartSchema, b);
    return this.shop.cartAdd(
      (r as any).shopUser.shopId,
      id,
      v.productId,
      v.quantity,
    );
  }
  @UseGuards(ShopAuthGuard)
  @Patch('tills/:id/cart/items/:productId')
  updateCart(
    @Req() r: Request,
    @Param('id') id: string,
    @Param('productId') p: string,
    @Body() b: unknown,
  ) {
    return this.shop.cartSet(
      (r as any).shopUser.shopId,
      id,
      p,
      parse(
        z.object({ quantity: z.coerce.number().int().positive().max(9999) }),
        b,
      ).quantity,
    );
  }
  @UseGuards(ShopAuthGuard)
  @Delete('tills/:id/cart/items/:productId')
  removeCart(
    @Req() r: Request,
    @Param('id') id: string,
    @Param('productId') p: string,
  ) {
    return this.shop.cartSet((r as any).shopUser.shopId, id, p, null);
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
