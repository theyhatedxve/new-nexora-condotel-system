import {
  Body,
  Controller,
  ForbiddenException,
  Header,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { getAllowedOrigins } from '../../auth/auth.config.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../../common/ownership/ownership.service.js';
import { RecordPropertyPaymentDto } from '../dto/record-property-payment.dto.js';
import { PayAtPropertyService } from './pay-at-property.service.js';

// @Controller sets the common URL prefix for these routes.
@Controller('payments')
// @Roles lists the account roles allowed to use this route or controller.
@Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'RECEPTIONIST')
export class PayAtPropertyController {
  constructor(private readonly collections: PayAtPropertyService) {}

  // @Post handles HTTP POST requests at the path shown.
  @Post('reservations/:reservationId/pay-at-property')
  // @HttpCode(200) returns HTTP 200 OK on success, including for this POST.
  @HttpCode(200)
  // This @Header tells browsers and caches not to store the response.
  @Header('Cache-Control', 'no-store')
  // This @Header says the response can differ by authorization and browser origin.
  @Header('Vary', 'Authorization, Origin')
  // @Throttle limits how many requests are allowed within the time window.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  // Handle a staff request to record an on-site payment.
  // Check the request origin before handing the collection to the service.
  async record(
    @Param('reservationId') id: string,
    @Body() input: RecordPropertyPaymentDto,
    @Headers('origin') origin: string | undefined,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    if (!origin || !getAllowedOrigins().includes(origin)) {
      throw new ForbiddenException('Request origin is not allowed.');
    }

    return {
      data: await this.collections.record(id, input, request.user),
    };
  }
}
