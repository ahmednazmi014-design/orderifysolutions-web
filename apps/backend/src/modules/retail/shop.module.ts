import { Module, OnApplicationBootstrap } from '@nestjs/common';
import { ShopController } from './shop.controller';
import { ShopService } from './shop.service';
import { ShopAuthGuard, ShopScannerGuard } from './shop.guards';
@Module({
  controllers: [ShopController],
  providers: [ShopService, ShopAuthGuard, ShopScannerGuard],
})
export class RetailShopModule implements OnApplicationBootstrap {
  constructor(private shop: ShopService) {}
  onApplicationBootstrap() {
    return this.shop.seedCodes();
  }
}
