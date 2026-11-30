import {
  Controller,
  Get,
  Header,
  Param,
  Req,
  Query,
} from '@nestjs/common';

import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';

import {
  Roles,
} from '../../common/decorators/roles.decorator.js';

import type {
  AuthenticatedUser,
} from '../../common/ownership/ownership.service.js';

import {
  RecordIdDto,
} from '../../common/validation/record-id.dto.js';

import {
  StaffPaymentsService,
} from './staff-payments.service.js';

import {
  StaffPaymentsQueryDto,
} from '../dto/staff-payments-query.dto.js';


type StaffRequest = Request & {
  user?: AuthenticatedUser;
};

// @Controller sets the common URL prefix for these routes.
@Controller('staff/payments')
// @Roles lists the account roles allowed to use this route or controller.
@Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'RECEPTIONIST')
// @Throttle limits how many requests are allowed within the time window.
@Throttle({
  default: { limit: 30, ttl: 60_000 },
})
export class StaffPaymentsController {
  constructor(
    private readonly payments: StaffPaymentsService,
  ) {}

  // @Get handles HTTP GET requests at the path shown.
  @Get()
  // This @Header tells browsers and caches not to store the response.
  @Header('Cache-Control', 'no-store')
  // This @Header says the response can differ by authorization and browser origin.
  @Header('Vary', 'Authorization, Origin')
  // Handle staff requests to list payment records.
  // Pass the filters and signed-in staff identity to the payment list service.
  async list(
    @Query() query: StaffPaymentsQueryDto,
    @Req() request: StaffRequest,
  ) {
    return {
      data: await this.payments.list(
        request.user,
        query,
      ),
    };
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  // Handle staff requests to view one payment record.
  async detail(
    @Param() params: RecordIdDto,
    @Req() request: StaffRequest,
  ) {
    return {
      data: await this.payments.detail(
        params.id,
        request.user,
      ),
    };
  }
}
