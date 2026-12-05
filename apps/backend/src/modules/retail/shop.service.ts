import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { Prisma, ShopUser } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export function normalizeShopSignupCode(input: string): string | null {
  const normalized = input.toUpperCase().replace(/[\s-]/g, '');
  return /^[A-HJ-NP-Z2-9]{32}$/.test(normalized) ? normalized : null;
}
export function hashShopSignupCode(input: string): string | null {
  const normalized = normalizeShopSignupCode(input);
  return normalized
    ? createHash('sha256').update(normalized, 'utf8').digest('hex')
    : null;
}
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const money = (v: Prisma.Decimal | number | string) =>
  new Prisma.Decimal(v).toDecimalPlaces(2);
const safeUser = (u: ShopUser) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  shopId: u.shopId,
  role: u.role,
});
@Injectable()
export class ShopService {
  constructor(private prisma: PrismaService) {}
  async seedCodes() {
    const hashes = [
      ...new Set(
        (process.env.SHOP_SIGNUP_CODE_HASHES ?? '')
          .split(/[\s,]+/)
          .filter((x) => /^[a-f\d]{64}$/i.test(x))
          .map((x) => x.toLowerCase()),
      ),
    ];
    if (hashes.length)
      await this.prisma.shopSignupCode.createMany({
        data: hashes.map((codeHash) => ({ codeHash })),
        skipDuplicates: true,
      });
  }
  async register(b: any) {
    const codeHash = hashShopSignupCode(String(b.signupCode));
    if (!codeHash) throw new UnauthorizedException('Invalid signup code');
    const passhash = await bcrypt.hash(b.password, 12);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.shopSignupCode.findUnique({ where: { codeHash } });
        if (!row) throw new UnauthorizedException('Invalid signup code');
        const used = await tx.shopSignupCode.updateMany({
          where: {
            id: row.id,
            consumedAt: null,
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          data: { consumedAt: new Date() },
        });
        if (used.count !== 1)
          throw new UnauthorizedException('Invalid signup code');
        const shop = await tx.shopAccount.create({
          data: { name: b.shopName },
        });
        const user = await tx.shopUser.create({
          data: {
            shopId: shop.id,
            name: b.ownerName,
            email: b.email.toLowerCase(),
            passwordHash: passhash,
          },
        });
        const token = randomBytes(32).toString('base64url');
        await tx.shopSession.create({
          data: {
            userId: user.id,
            tokenHash: hash(token),
            expiresAt: new Date(Date.now() + 30 * 86400000),
          },
        });
        return { token, account: shop, user: safeUser(user) };
      });
    } catch (e) {
      if (e instanceof UnauthorizedException) throw e;
      if (e?.code === 'P2002')
        throw new ConflictException('Account already exists');
      throw e;
    }
  }
  async login(b: any) {
    const user = await this.prisma.shopUser.findUnique({
      where: { email: b.email.toLowerCase() },
    });
    if (!user || !(await bcrypt.compare(b.password, user.passwordHash)))
      throw new UnauthorizedException('Invalid credentials');
    const token = randomBytes(32).toString('base64url');
    await this.prisma.shopSession.create({
      data: {
        userId: user.id,
        tokenHash: hash(token),
        expiresAt: new Date(Date.now() + 30 * 86400000),
      },
    });
    return {
      token,
      account: await this.prisma.shopAccount.findUnique({
        where: { id: user.shopId },
      }),
      user: safeUser(user),
    };
  }
  async owner(token?: string) {
    if (!token) throw new UnauthorizedException();
    const s = await this.prisma.shopSession.findUnique({
      where: { tokenHash: hash(token) },
      include: { user: true },
    });
    if (!s || s.revokedAt || s.expiresAt <= new Date())
      throw new UnauthorizedException();
    return s.user;
  }
  async logout(token?: string) {
    if (token)
      await this.prisma.shopSession.updateMany({
        where: { tokenHash: hash(token), revokedAt: null },
        data: { revokedAt: new Date() },
      });
  }
  async productList(shopId: string, q = '') {
    return this.prisma.shopProduct.findMany({
      where: {
        shopId,
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { sku: { contains: q, mode: 'insensitive' } },
                { barcode: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { name: 'asc' },
    });
  }
  async createProduct(shopId: string, b: any) {
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.shopProduct.create({
        data: { ...b, shopId, price: money(b.price), stock: b.stock ?? 0 },
      });
      if (product.stock.gt(0)) {
        await tx.shopStockMovement.create({
          data: {
            shopId,
            productId: product.id,
            quantityDelta: product.stock,
            reason: 'OPENING_STOCK',
          },
        });
      }
      return product;
    });
  }
  async updateProduct(shopId: string, id: string, b: any) {
    const r = await this.prisma.shopProduct.updateMany({
      where: { id, shopId },
      data: {
        ...b,
        ...(b.price !== undefined ? { price: money(b.price) } : {}),
      },
    });
    if (!r.count) throw new NotFoundException();
    return this.prisma.shopProduct.findUnique({ where: { id } });
  }
  async createTill(shopId: string, name: string) {
    return this.prisma.$transaction(async (tx) => {
      const till = await tx.shopTill.create({ data: { shopId, name } });
      const cart = await tx.shopCart.create({ data: { tillId: till.id } });
      return {
        id: till.id,
        name: till.name,
        cart: await this.cart(tx, cart.id, shopId),
      };
    });
  }
  async till(shopId: string, id: string) {
    const t = await this.prisma.shopTill.findFirst({ where: { id, shopId } });
    if (!t) throw new NotFoundException();
    return t;
  }
  async cart(tx: any, cartId: string, shopId: string) {
    const c = await tx.shopCart.findFirst({
      where: { id: cartId, till: { shopId }, status: 'OPEN' },
      include: { items: { include: { product: true } } },
    });
    if (!c) throw new NotFoundException('Open cart not found');
    let subtotal = new Prisma.Decimal(0);
    const items = c.items.map((i: any) => {
      const line = money(i.product.price.mul(i.quantity));
      subtotal = subtotal.add(line);
      return {
        productId: i.productId,
        name: i.product.name,
        sku: i.product.sku,
        barcode: i.product.barcode,
        quantity: i.quantity,
        unitPrice: i.product.price.toNumber(),
        lineTotal: line.toNumber(),
        stockOnHand: i.product.stock.toNumber(),
      };
    });
    const account = await tx.shopAccount.findUnique({
      where: { id: shopId },
      select: { currency: true, taxRatePercent: true },
    });
    const taxAmount = money(
      subtotal.mul(account?.taxRatePercent ?? 0).div(100),
    );
    return {
      id: c.id,
      items,
      subtotal: subtotal.toNumber(),
      taxAmount: taxAmount.toNumber(),
      total: money(subtotal.add(taxAmount)).toNumber(),
      currency: account?.currency ?? 'PKR',
    };
  }
  async getCart(shopId: string, tillId: string) {
    await this.till(shopId, tillId);
    const c = await this.prisma.shopCart.findFirst({
      where: { tillId, status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
    });
    if (!c) throw new NotFoundException();
    return this.cart(this.prisma, c.id, shopId);
  }
  async pairing(shopId: string, tillId: string) {
    await this.till(shopId, tillId);
    const code = randomBytes(24).toString('base64url');
    const expiresAt = new Date(Date.now() + 3 * 60_000);
    await this.prisma.shopPairing.create({
      data: { tillId, codeHash: hash(code), expiresAt },
    });
    return { code, expiresAt };
  }
  async claim(code: string) {
    const codeHash = hash(code);
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 12 * 3600000);
    try {
      const tillId = await this.prisma.$transaction(async (tx) => {
        const p = await tx.shopPairing.findUnique({ where: { codeHash } });
        if (!p) throw new UnauthorizedException('Invalid pairing');
        const r = await tx.shopPairing.updateMany({
          where: { id: p.id, claimedAt: null, expiresAt: { gt: new Date() } },
          data: { claimedAt: new Date() },
        });
        if (!r.count) throw new UnauthorizedException('Invalid pairing');
        await tx.shopScannerSession.create({
          data: { tillId: p.tillId, tokenHash: hash(token), expiresAt },
        });
        return p.tillId;
      });
      const till = await this.prisma.shopTill.findUnique({
        where: { id: tillId },
      });
      return { token, result: { tillId, tillName: till!.name, expiresAt } };
    } catch (e) {
      throw e;
    }
  }
  async scanner(token?: string) {
    if (!token) throw new UnauthorizedException();
    const s = await this.prisma.shopScannerSession.findUnique({
      where: { tokenHash: hash(token) },
      include: { till: true },
    });
    if (!s || s.revokedAt || s.expiresAt <= new Date())
      throw new UnauthorizedException();
    return {
      session: s,
      result: {
        tillId: s.tillId,
        tillName: s.till.name,
        expiresAt: s.expiresAt,
      },
    };
  }
  async scan(
    token: string,
    eventId: string,
    selector: { code?: string; productId?: string },
  ) {
    if (!!selector.code === !!selector.productId)
      throw new BadRequestException('Provide exactly one product selector');
    const { session } = await this.scanner(token);
    return this.prisma.$transaction(async (tx) => {
      const matches = selector.code
        ? await tx.shopProduct.findMany({
            where: {
              shopId: session.till.shopId,
              active: true,
              OR: [{ barcode: selector.code }, { sku: selector.code }],
            },
            take: 2,
          })
        : [
            await tx.shopProduct.findFirst({
              where: {
                shopId: session.till.shopId,
                active: true,
                id: selector.productId,
              },
            }),
          ].filter(Boolean);
      if (matches.length > 1)
        throw new ConflictException(
          'Scanned code is ambiguous; search and select the intended product',
        );
      const p = matches[0];
      if (!p) throw new NotFoundException('Product not found');
      const claim = await tx.shopScanEvent.createMany({
        data: [{ sessionId: session.id, eventId, productId: p.id }],
        skipDuplicates: true,
      });
      const added = claim.count === 1;
      if (added) {
        let cart = await tx.shopCart.findFirst({
          where: { tillId: session.tillId, status: 'OPEN' },
          orderBy: { createdAt: 'desc' },
        });
        if (!cart)
          cart = await tx.shopCart.create({ data: { tillId: session.tillId } });
        await tx.shopCartItem.upsert({
          where: { cartId_productId: { cartId: cart.id, productId: p.id } },
          create: {
            cartId: cart.id,
            productId: p.id,
            quantity: 1,
            unitPrice: p.price,
          },
          update: { quantity: { increment: 1 } },
        });
      }
      const cart = await tx.shopCart.findFirst({
        where: { tillId: session.tillId, status: 'OPEN' },
        orderBy: { createdAt: 'desc' },
      });
      return {
        added,
        product: {
          id: p.id,
          name: p.name,
          sku: p.sku,
          barcode: p.barcode,
          price: p.price.toNumber(),
        },
        cart: await this.cart(tx, cart!.id, session.till.shopId),
      };
    });
  }
  async scannerProducts(token: string, q = '') {
    const { session } = await this.scanner(token);
    return (
      await this.prisma.shopProduct.findMany({
        where: {
          shopId: session.till.shopId,
          active: true,
          ...(q
            ? {
                OR: [
                  { name: { contains: q, mode: 'insensitive' } },
                  { sku: { contains: q, mode: 'insensitive' } },
                  { barcode: { contains: q, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        select: {
          id: true,
          name: true,
          sku: true,
          barcode: true,
          price: true,
          stock: true,
        },
        take: 30,
        orderBy: { name: 'asc' },
      })
    ).map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      price: p.price.toNumber(),
      stockOnHand: p.stock.toNumber(),
    }));
  }
  async checkout(
    shopId: string,
    tillId: string,
    paymentMethod: string,
    customerId?: string,
  ) {
    if (!['CASH', 'CARD', 'OTHER', 'KHATA'].includes(paymentMethod))
      throw new BadRequestException('Invalid payment method');
    if (paymentMethod === 'KHATA' && !customerId)
      throw new BadRequestException('Select a customer for Khata checkout');
    await this.till(shopId, tillId);
    return this.prisma.$transaction(async (tx) => {
      if (
        customerId &&
        !(await tx.shopCustomer.findFirst({
          where: { id: customerId, shopId },
        }))
      )
        throw new NotFoundException('Customer not found');
      const cart = await tx.shopCart.findFirst({
        where: { tillId, status: 'OPEN' },
        include: { items: { include: { product: true } } },
      });
      if (!cart || !cart.items.length)
        throw new BadRequestException('Cart is empty');
      let subtotal = new Prisma.Decimal(0);
      for (const i of cart.items) {
        const p = await tx.shopProduct.findFirst({
          where: { id: i.productId, shopId, active: true },
        });
        if (!p || p.stock.lt(i.quantity))
          throw new BadRequestException('Insufficient stock');
        const decrement = await tx.shopProduct.updateMany({
          where: { id: p.id, shopId, active: true, stock: { gte: i.quantity } },
          data: { stock: { decrement: i.quantity } },
        });
        if (!decrement.count)
          throw new BadRequestException('Insufficient stock');
        subtotal = subtotal.add(money(p.price.mul(i.quantity)));
      }
      const account = await tx.shopAccount.findUniqueOrThrow({
        where: { id: shopId },
      });
      const taxAmount = money(subtotal.mul(account.taxRatePercent).div(100));
      const sale = await tx.shopSale.create({
        data: {
          tillId,
          cartId: cart.id,
          subtotal: money(subtotal),
          taxAmount,
          total: money(subtotal.add(taxAmount)),
          currency: account.currency,
          paymentMethod,
          customerId,
          items: {
            create: cart.items.map((i: any) => {
              const line = money(i.product.price.mul(i.quantity));
              return {
                productId: i.productId,
                name: i.product.name,
                sku: i.product.sku,
                barcode: i.product.barcode,
                quantity: i.quantity,
                unitPrice: i.product.price,
                lineTotal: line,
                taxAmount: money(line.mul(account.taxRatePercent).div(100)),
              };
            }),
          },
        },
        include: { items: true },
      });
      if (paymentMethod === 'KHATA' && customerId) {
        await tx.shopKhataEntry.create({
          data: {
            shopId,
            customerId,
            saleId: sale.id,
            type: 'CREDIT',
            amount: sale.total,
            note: `Sale ${sale.id}`,
          },
        });
      }
      await tx.shopCart.update({
        where: { id: cart.id },
        data: { status: 'CHECKED_OUT' },
      });
      await tx.shopCart.create({ data: { tillId } });
      return sale;
    });
  }

  async settings(shopId: string) {
    return {
      account: await this.prisma.shopAccount.findUniqueOrThrow({
        where: { id: shopId },
        select: {
          id: true,
          name: true,
          country: true,
          currency: true,
          timezone: true,
          taxMode: true,
          taxRatePercent: true,
        },
      }),
    };
  }
  async updateSettings(
    shopId: string,
    data: {
      country?: string;
      currency?: string;
      timezone?: string;
      taxRatePercent?: number;
    },
  ) {
    if (data.timezone) {
      try {
        new Intl.DateTimeFormat('en', { timeZone: data.timezone });
      } catch {
        throw new BadRequestException('Invalid IANA timezone');
      }
    }
    const account = await this.prisma.shopAccount.update({
      where: { id: shopId },
      data,
    });
    return {
      account: {
        id: account.id,
        name: account.name,
        country: account.country,
        currency: account.currency,
        timezone: account.timezone,
        taxMode: account.taxMode,
        taxRatePercent: account.taxRatePercent,
      },
    };
  }
  async sales(shopId: string) {
    return this.prisma.shopSale.findMany({
      where: { till: { shopId } },
      include: { items: true, till: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
  async customers(shopId: string) {
    return this.prisma.shopCustomer.findMany({
      where: { shopId },
      orderBy: { name: 'asc' },
    });
  }
  async createCustomer(shopId: string, data: any) {
    return this.prisma.shopCustomer.create({ data: { ...data, shopId } });
  }
  async suppliers(shopId: string) {
    return this.prisma.shopSupplier.findMany({
      where: { shopId },
      orderBy: { name: 'asc' },
    });
  }
  async createSupplier(shopId: string, data: any) {
    return this.prisma.shopSupplier.create({ data: { ...data, shopId } });
  }
  async purchases(shopId: string) {
    return this.prisma.shopPurchase.findMany({
      where: { shopId },
      include: {
        supplier: { select: { name: true } },
        items: { include: { product: { select: { name: true, sku: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
  async purchase(shopId: string, data: any) {
    return this.prisma.$transaction(async (tx) => {
      if (
        data.supplierId &&
        !(await tx.shopSupplier.findFirst({
          where: { id: data.supplierId, shopId },
        }))
      )
        throw new NotFoundException('Supplier not found');
      const products = await Promise.all(
        data.items.map((i: any) =>
          tx.shopProduct.findFirst({ where: { id: i.productId, shopId } }),
        ),
      );
      if (products.some((p) => !p))
        throw new NotFoundException('Product not found');
      const total = money(
        data.items.reduce(
          (sum: number, i: any) => sum + i.quantity * i.unitCost,
          0,
        ),
      );
      const purchase = await tx.shopPurchase.create({
        data: {
          shopId,
          supplierId: data.supplierId,
          reference: data.reference,
          total,
          items: {
            create: data.items.map((i: any) => ({
              productId: i.productId,
              quantity: i.quantity,
              unitCost: money(i.unitCost),
            })),
          },
        },
        include: { items: true },
      });
      for (const i of data.items) {
        const updated = await tx.shopProduct.updateMany({
          where: { id: i.productId, shopId },
          data: { stock: { increment: i.quantity } },
        });
        if (updated.count !== 1)
          throw new NotFoundException('Product not found');
        await tx.shopStockMovement.create({
          data: {
            shopId,
            productId: i.productId,
            quantityDelta: i.quantity,
            reason: 'PURCHASE',
            note: data.reference,
          },
        });
      }
      return purchase;
    });
  }
  async movements(shopId: string) {
    return this.prisma.shopStockMovement.findMany({
      where: { shopId },
      include: { product: { select: { name: true, sku: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
  async adjustStock(
    shopId: string,
    productId: string,
    delta: number,
    reason: string,
    note?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const p = await tx.shopProduct.findFirst({
        where: { id: productId, shopId },
      });
      if (!p) throw new NotFoundException('Product not found');
      if (p.stock.add(delta).lt(0))
        throw new BadRequestException('Adjustment would make stock negative');
      const updated = await tx.shopProduct.updateMany({
        where: {
          id: productId,
          shopId,
          stock: { gte: delta < 0 ? -delta : 0 },
        },
        data: { stock: { increment: delta } },
      });
      if (updated.count !== 1)
        throw new BadRequestException('Stock changed; refresh and retry');
      return tx.shopStockMovement.create({
        data: {
          shopId,
          productId,
          quantityDelta: delta,
          reason,
          note,
        },
      });
    });
  }
  async returnSale(shopId: string, saleId: string, data: any) {
    return this.prisma.$transaction(async (tx) => {
      const sale = await tx.shopSale.findFirst({
        where: { id: saleId, till: { shopId } },
        include: { items: true },
      });
      if (!sale) throw new NotFoundException('Sale not found');
      let total = new Prisma.Decimal(0);
      const lines: any[] = [];
      for (const req of data.items) {
        const item = await tx.shopSaleItem.findFirst({
          where: { id: req.saleItemId, saleId },
        });
        if (
          !item ||
          !sale.items.some((i) => i.id === req.saleItemId) ||
          req.quantity < 1
        )
          throw new BadRequestException('Invalid returned item');
        const nextReturned = item.returnedQuantity + req.quantity;
        if (nextReturned > item.quantity)
          throw new BadRequestException('Return exceeds sold quantity');
        const claimed = await tx.shopSaleItem.updateMany({
          where: {
            id: item.id,
            saleId,
            returnedQuantity: item.returnedQuantity,
          },
          data: { returnedQuantity: { increment: req.quantity } },
        });
        if (claimed.count !== 1)
          throw new BadRequestException(
            'Return quantity changed; refresh and retry',
          );
        const taxBefore = money(
          item.taxAmount.mul(item.returnedQuantity).div(item.quantity),
        );
        const taxAfter = money(
          item.taxAmount.mul(nextReturned).div(item.quantity),
        );
        const amount = money(
          item.unitPrice.mul(req.quantity).add(taxAfter.sub(taxBefore)),
        );
        total = total.add(amount);
        lines.push({
          saleItemId: item.id,
          productId: item.productId,
          quantity: req.quantity,
          amount,
        });
      }
      const ret = await tx.shopSaleReturn.create({
        data: {
          shopId,
          saleId,
          reason: data.reason,
          refundMethod: data.refundMethod,
          total: money(total),
          items: {
            create: lines.map(({ saleItemId, quantity, amount }) => ({
              saleItemId,
              quantity,
              amount,
            })),
          },
        },
        include: { items: true },
      });
      for (const l of lines) {
        const restocked = await tx.shopProduct.updateMany({
          where: { id: l.productId, shopId },
          data: { stock: { increment: l.quantity } },
        });
        if (restocked.count !== 1)
          throw new NotFoundException('Returned product not found');
        await tx.shopStockMovement.create({
          data: {
            shopId,
            productId: l.productId,
            quantityDelta: l.quantity,
            reason: 'SALE_RETURN',
            note: saleId,
          },
        });
      }
      return ret;
    });
  }
  async report(shopId: string, from?: Date, to?: Date) {
    if (
      (from && Number.isNaN(from.getTime())) ||
      (to && Number.isNaN(to.getTime())) ||
      (from && to && from > to)
    )
      throw new BadRequestException('Invalid report date range');
    const where = {
      till: { shopId },
      createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) },
    };
    const [sales, returns, movements, totalProducts, lowStockProducts, top] =
      await Promise.all([
        this.prisma.shopSale.aggregate({
          where,
          _count: true,
          _sum: { total: true },
        }),
        this.prisma.shopSaleReturn.aggregate({
          where: {
            shopId,
            createdAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          },
          _sum: { total: true },
          _count: true,
        }),
        this.prisma.shopStockMovement.count({
          where: {
            shopId,
            createdAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          },
        }),
        this.prisma.shopProduct.count({ where: { shopId } }),
        this.prisma.shopProduct.count({ where: { shopId, stock: { lte: 5 } } }),
        this.prisma.shopSaleItem.groupBy({
          by: ['productId', 'name'],
          where: {
            sale: {
              is: {
                till: { is: { shopId } },
                createdAt: {
                  ...(from ? { gte: from } : {}),
                  ...(to ? { lte: to } : {}),
                },
              },
            },
          },
          _sum: { quantity: true },
          orderBy: { _sum: { quantity: 'desc' } },
          take: 5,
        }),
      ]);
    const revenue = sales._sum.total ?? new Prisma.Decimal(0);
    const refunds = returns._sum.total ?? new Prisma.Decimal(0);
    return {
      salesCount: sales._count,
      revenue: revenue.toNumber(),
      refunds: refunds.toNumber(),
      netRevenue: revenue.sub(refunds).toNumber(),
      salesTotal: revenue.toNumber(),
      returnsCount: returns._count,
      returnsTotal: refunds.toNumber(),
      movementCount: movements,
      totalProducts,
      lowStockProducts,
      lowStockThreshold: 5,
      topProducts: top.map((p) => ({
        id: p.productId,
        name: p.name,
        quantity: p._sum.quantity ?? 0,
      })),
    };
  }
  async staff(shopId: string) {
    return this.prisma.shopUser.findMany({
      where: { shopId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }
  async createStaff(shopId: string, d: any) {
    const passwordHash = await bcrypt.hash(d.password, 12);
    return this.prisma.shopUser.create({
      data: {
        shopId,
        name: d.name,
        email: d.email.toLowerCase(),
        passwordHash,
        role: d.role ?? 'CASHIER',
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });
  }
  async openShift(
    shopId: string,
    tillId: string,
    userId: string,
    openingCash: number,
  ) {
    await this.till(shopId, tillId);
    return this.prisma.$transaction(async (tx) => {
      if (
        await tx.shopShift.findFirst({
          where: { shopId, tillId, closedAt: null },
        })
      )
        throw new ConflictException('Shift already open');
      return tx.shopShift.create({
        data: {
          shopId,
          tillId,
          openedById: userId,
          openingCash: money(openingCash),
        },
      });
    });
  }
  async shifts(shopId: string) {
    return this.prisma.shopShift.findMany({
      where: { shopId },
      include: {
        till: { select: { name: true } },
        opener: { select: { name: true } },
        closer: { select: { name: true } },
      },
      orderBy: { openedAt: 'desc' },
      take: 100,
    });
  }
  async closeShift(
    shopId: string,
    shiftId: string,
    userId: string,
    closingCash: number,
  ) {
    const r = await this.prisma.shopShift.updateMany({
      where: { id: shiftId, shopId, closedAt: null },
      data: {
        closedById: userId,
        closingCash: money(closingCash),
        closedAt: new Date(),
      },
    });
    if (!r.count) throw new NotFoundException('Open shift not found');
    return this.prisma.shopShift.findFirst({ where: { id: shiftId, shopId } });
  }
  async cartAdd(
    shopId: string,
    tillId: string,
    productId: string,
    quantity: number,
  ) {
    await this.till(shopId, tillId);
    return this.prisma.$transaction(async (tx) => {
      const p = await tx.shopProduct.findFirst({
        where: { id: productId, shopId, active: true },
      });
      if (!p) throw new NotFoundException('Product not found');
      let c = await tx.shopCart.findFirst({
        where: { tillId, status: 'OPEN' },
        orderBy: { createdAt: 'desc' },
      });
      if (!c) c = await tx.shopCart.create({ data: { tillId } });
      await tx.shopCartItem.upsert({
        where: { cartId_productId: { cartId: c.id, productId } },
        create: { cartId: c.id, productId, quantity, unitPrice: p.price },
        update: { quantity: { increment: quantity }, unitPrice: p.price },
      });
      return this.cart(tx, c.id, shopId);
    });
  }
  async cartSet(
    shopId: string,
    tillId: string,
    productId: string,
    quantity: number | null,
  ) {
    await this.till(shopId, tillId);
    const c = await this.prisma.shopCart.findFirst({
      where: { tillId, status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
    });
    if (!c) throw new NotFoundException('Cart not found');
    if (quantity === null)
      await this.prisma.shopCartItem.deleteMany({
        where: { cartId: c.id, productId },
      });
    else {
      if (
        !(await this.prisma.shopProduct.findFirst({
          where: { id: productId, shopId },
        }))
      )
        throw new NotFoundException('Product not found');
      const r = await this.prisma.shopCartItem.updateMany({
        where: { cartId: c.id, productId },
        data: { quantity },
      });
      if (!r.count) throw new NotFoundException('Cart item not found');
    }
    return this.cart(this.prisma, c.id, shopId);
  }

  async logoutScanner(token?: string) {
    if (token)
      await this.prisma.shopScannerSession.updateMany({
        where: { tokenHash: hash(token), revokedAt: null },
        data: { revokedAt: new Date() },
      });
  }

  async khata(shopId: string) {
    const customers = await this.prisma.shopCustomer.findMany({
      where: { shopId },
      include: {
        khataEntries: { orderBy: { createdAt: 'desc' }, take: 50 },
      },
      orderBy: { name: 'asc' },
    });
    return customers.map((customer) => ({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      balance: customer.khataEntries
        .reduce((total, entry) => total.add(entry.amount), new Prisma.Decimal(0))
        .toDecimalPlaces(2)
        .toNumber(),
      entries: customer.khataEntries.map((entry) => ({
        id: entry.id,
        type: entry.type,
        amount: entry.amount.toNumber(),
        note: entry.note,
        saleId: entry.saleId,
        createdAt: entry.createdAt,
      })),
    }));
  }

  async addKhataEntry(
    shopId: string,
    customerId: string,
    amount: number,
    type: 'CREDIT' | 'PAYMENT',
    note?: string,
    saleId?: string,
    clientRequestId?: string,
  ) {
    const value = money(amount);
    if (value.lte(0)) throw new BadRequestException('Amount must be greater than zero');
    return this.prisma.$transaction(async (tx) => {
      const customer = await tx.shopCustomer.findFirst({ where: { id: customerId, shopId } });
      if (!customer) throw new NotFoundException('Shop customer not found');
      if (saleId) {
        const sale = await tx.shopSale.findFirst({ where: { id: saleId, till: { shopId } } });
        if (!sale) throw new NotFoundException('Shop sale not found');
      }
      if (clientRequestId) {
        const existing = await tx.shopKhataEntry.findUnique({ where: { clientRequestId } });
        if (existing) return existing;
      }
      return tx.shopKhataEntry.create({
        data: {
          shopId,
          customerId,
          saleId,
          type,
          amount: type === 'PAYMENT' ? value.neg() : value,
          note: note?.trim() || undefined,
          clientRequestId,
        },
      });
    });
  }
}
