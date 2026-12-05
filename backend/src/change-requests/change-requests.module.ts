import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RoomsModule } from '../rooms/rooms.module.js';
import { RoomTypesModule } from '../room-types/room-types.module.js';
import { AmenitiesModule } from '../amenities/amenities.module.js';
import { RoomImagesModule } from '../room-images/room-images.module.js';
import { ChangeRequestsController } from './change-requests.controller.js';
import { ChangeRequestsService } from './change-requests.service.js';
import { ChangeRequestReviewService } from './change-request-review.service.js';
import { ChangeRequestInterceptor } from './change-request.interceptor.js';

@Global()
@Module({
  imports: [PrismaModule, RoomsModule, RoomTypesModule, AmenitiesModule, RoomImagesModule],
  controllers: [ChangeRequestsController],
  providers: [ChangeRequestsService, ChangeRequestReviewService, ChangeRequestInterceptor],
  exports: [ChangeRequestsService, ChangeRequestInterceptor],
})
export class ChangeRequestsModule {}
