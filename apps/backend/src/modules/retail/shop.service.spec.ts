import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  hashShopSignupCode,
  normalizeShopSignupCode,
  ShopService,
} from './shop.service';
describe('Shop signup code normalization', () => {
  const code = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  it('accepts case-insensitive pasted codes with spacing and dashes', () => {
    expect(
      normalizeShopSignupCode('abcd-efgh jklm-npqr stuv-wxyz 2345-6789'),
    ).toBe(code);
    expect(hashShopSignupCode(code.toLowerCase())).toBe(
      hashShopSignupCode(code),
    );
  });
  it('rejects malformed codes', () => {
    expect(normalizeShopSignupCode('short')).toBeNull();
    expect(hashShopSignupCode('invalid')).toBeNull();
  });
});

function setupShopService() {
  const tx = {
    shopProduct: { findFirst: jest.fn(), updateMany: jest.fn() },
    shopStockMovement: { create: jest.fn() },
    shopSale: { findFirst: jest.fn() },
    shopSaleItem: { findFirst: jest.fn(), updateMany: jest.fn() },
    shopSaleReturn: { create: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn(
      (operation: (client: typeof tx) => Promise<unknown>) => operation(tx),
    ),
  } as unknown as PrismaService;
  return { tx, service: new ShopService(prisma) };
}

describe('Shop inventory and returns', () => {
  it('scopes stock adjustments to the authenticated Shop tenant', async () => {
    const { tx, service } = setupShopService();
    tx.shopProduct.findFirst.mockResolvedValue(null);

    await expect(
      service.adjustStock('shop-a', 'product-from-shop-b', -1, 'COUNT'),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(tx.shopProduct.findFirst).toHaveBeenCalledWith({
      where: { id: 'product-from-shop-b', shopId: 'shop-a' },
    });
    expect(tx.shopProduct.updateMany).not.toHaveBeenCalled();
  });

  it('rejects an adjustment that would make Shop stock negative', async () => {
    const { tx, service } = setupShopService();
    tx.shopProduct.findFirst.mockResolvedValue({
      stock: new Prisma.Decimal('1.000'),
    });

    await expect(
      service.adjustStock('shop-a', 'product-a', -2, 'COUNT'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(tx.shopProduct.updateMany).not.toHaveBeenCalled();
  });

  it('refunds tax with a partial return and blocks an over-return', async () => {
    const { tx, service } = setupShopService();
    const item = {
      id: 'sale-line-a',
      saleId: 'sale-a',
      productId: 'product-a',
      quantity: 3,
      returnedQuantity: 0,
      unitPrice: new Prisma.Decimal('10.00'),
      lineTotal: new Prisma.Decimal('30.00'),
      taxAmount: new Prisma.Decimal('4.00'),
    };
    tx.shopSale.findFirst.mockResolvedValue({ id: 'sale-a', items: [item] });
    tx.shopSaleItem.findFirst.mockResolvedValue(item);
    tx.shopSaleItem.updateMany.mockResolvedValue({ count: 1 });
    tx.shopSaleReturn.create.mockImplementation(({ data }) =>
      Promise.resolve({ id: 'return-a', ...data }),
    );
    tx.shopProduct.updateMany.mockResolvedValue({ count: 1 });
    tx.shopStockMovement.create.mockResolvedValue({ id: 'movement-a' });

    const result = await service.returnSale('shop-a', 'sale-a', {
      refundMethod: 'CASH',
      items: [{ saleItemId: 'sale-line-a', quantity: 1 }],
    });

    expect(Number(result.total)).toBe(11.33);
    expect(tx.shopSaleItem.updateMany).toHaveBeenCalledWith({
      where: { id: 'sale-line-a', saleId: 'sale-a', returnedQuantity: 0 },
      data: { returnedQuantity: { increment: 1 } },
    });

    tx.shopSaleItem.findFirst.mockResolvedValue({
      ...item,
      returnedQuantity: 2,
    });
    await expect(
      service.returnSale('shop-a', 'sale-a', {
        refundMethod: 'CASH',
        items: [{ saleItemId: 'sale-line-a', quantity: 2 }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
