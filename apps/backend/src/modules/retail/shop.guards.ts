import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ShopService } from './shop.service';
@Injectable()
export class ShopAuthGuard implements CanActivate {
  constructor(private shop: ShopService) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    req.shopUser = await this.shop.owner(req.cookies?.shop_session);
    return true;
  }
}
@Injectable()
export class ShopScannerGuard implements CanActivate {
  constructor(private shop: ShopService) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const v = await this.shop.scanner(req.cookies?.shop_scanner);
    req.shopScanner = v.result;
    req.shopScannerToken = req.cookies?.shop_scanner;
    return true;
  }
}
