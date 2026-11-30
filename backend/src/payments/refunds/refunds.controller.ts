import {
  Body,
  Controller,
  ForbiddenException,
  Get,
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
import { CreateRefundDto } from '../dto/create-refund.dto.js';
import { RefundsService } from './refunds.service.js';

// @Controller sets the common URL prefix for these routes.
@Controller('payments')
// @Roles lists the account roles allowed to use this route or controller.
@Roles('SUPER_ADMIN')
export class RefundsController {
  constructor(private readonly refunds: RefundsService) {}

  // @Post handles HTTP POST requests at the path shown.
  @Post(':paymentId/refunds')
  // @HttpCode(200) returns HTTP 200 OK on success, including for this POST.
  @HttpCode(200)
  // This @Header tells browsers and caches not to store the response.
  @Header('Cache-Control', 'no-store')
  // This @Header says the response can differ by authorization and browser origin.
  @Header('Vary', 'Authorization, Origin')
  // @Throttle limits how many requests are allowed within the time window.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  // Handle Super Admin refund requests.
  // Forward the target payment and validated refund details to the service.
  async create(
    @Param('paymentId') id: string,
    @Body() input: CreateRefundDto,
    @Headers('origin') origin: string | undefined,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    if (!origin || !getAllowedOrigins().includes(origin)) {
      throw new ForbiddenException('Request origin is not allowed.');
    }

    return {
      data: await this.refunds.create(id, input, request.user),
    };
  }

  // @Get handles HTTP GET requests at the path shown.
  @Get('refunds/:refundId')
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  // Return the status of an existing refund.
  async read(
    @Param('refundId') id: string,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    return {
      data: await this.refunds.forUser(id, request.user),
    };
  }
}
