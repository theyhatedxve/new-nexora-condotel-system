import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';
import { RolesGuard } from './common/guards/roles.guard.js';

import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { RoomTypesModule } from './room-types/room-types.module.js';
import { RoomsModule } from './rooms/rooms.module.js';
import { AmenitiesModule } from './amenities/amenities.module.js';
import { RoomImagesModule } from './room-images/room-images.module.js';
import { RoomBlocksModule } from './room-blocks/room-blocks.module.js';
import { AvailabilityModule } from './availability/availability.module.js';
import { ReservationsModule } from './reservations/reservations.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { GuestsModule } from './guests/guests.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { AuditModule } from './audit/audit.module.js';
import { SettingsModule } from './settings/settings.module.js';
import { UsersModule } from './users/users.module.js';
import { BookingNotificationsModule } from './notifications/booking-notifications.module.js';
import { ChangeRequestsModule } from './change-requests/change-requests.module.js';

@Module({
  imports: [
    PrismaModule,
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 60,
      },
    ]),
    AuthModule,
    RoomTypesModule,
    RoomsModule,
    AmenitiesModule,
    RoomImagesModule,
    RoomBlocksModule,
    AvailabilityModule,
    ReservationsModule,
    DashboardModule,
    GuestsModule,
    ReportsModule,
    AuditModule,
    SettingsModule,
    UsersModule,
    BookingNotificationsModule,
    ChangeRequestsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
