import { RetryCheckoutDto } from '../dto/retry-checkout.dto.js';
import { Body, Controller, ForbiddenException, Get, Header, Headers, HttpCode, Param, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { getAllowedOrigins } from '../../auth/auth.config.js';
import { CheckoutService } from './checkout.service.js';
import { CreateCheckoutDto } from '../dto/create-checkout.dto.js';
import type { Request } from 'express';
import { Roles } from '../../common/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../../common/ownership/ownership.service.js';
import { PaymentSummaryService } from '../summary/payment-summary.service.js';

// @Controller sets the common URL prefix for these routes.
@Controller('payments')
export class PaymentsController {
  constructor(private readonly summaries: PaymentSummaryService, private readonly checkout: CheckoutService) {}

  // @Get handles HTTP GET requests at the path shown.
  @Get('reservations/:reservationId/checkout')
  // @Roles lists the account roles allowed to use this route or controller.
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'RECEPTIONIST', 'GUEST')
  // This @Header tells browsers and caches not to store the response.
  @Header('Cache-Control', 'no-store')
  // This @Header says the response can differ by authorization and browser origin.
  @Header('Vary', 'Authorization, Origin')
  // Return the current checkout state without creating a new session.
  async currentCheckout(@Param('reservationId') id: string, @Req() request: Request & { user?: AuthenticatedUser }) {
    return { data: await this.checkout.currentForUser(id, request.user) };
  }

  // @Post handles HTTP POST requests at the path shown.
  @Post('reservations/:reservationId/checkout')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'RECEPTIONIST', 'GUEST')
  // @HttpCode(200) returns HTTP 200 OK on success, including for this POST.
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  // @Throttle limits how many requests are allowed within the time window.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  // Handle checkout requests for existing reservations.
  async createCheckout(@Param('reservationId') id: string, @Body() input: CreateCheckoutDto,
    @Headers('origin') origin: string | undefined, @Req() request: Request & { user?: AuthenticatedUser }) {
    if (!origin || !getAllowedOrigins().includes(origin)) throw new ForbiddenException('Request origin is not allowed.');
    return { data: await this.checkout.startForUser(id, input.requestId, request.user) };
  }

  @Get('reservations/:reservationId/checkout/retry')
  @Roles('GUEST')
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  // Return the attempt the guest can use to request a retry.
  async retryTarget(@Param('reservationId') id: string, @Req() request: Request & { user?: AuthenticatedUser }) {
    return { data: await this.checkout.retryTargetForUser(id, request.user) };
  }

  @Post('reservations/:reservationId/checkout/retry')
  @Roles('GUEST')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Header('Vary', 'Authorization, Origin')
  // Handle checkout retry requests.
  async retry(@Param('reservationId') id: string, @Body() input: RetryCheckoutDto,
    @Headers('origin') origin: string | undefined, @Req() request: Request & { user?: AuthenticatedUser }) {
    if (!origin || !getAllowedOrigins().includes(origin)) throw new ForbiddenException('Request origin is not allowed.');
    return { data: await this.checkout.retryForUser(id, input.previousPaymentId, input.requestId, request.user) };
  }

  @Get('reservations/:reservationId/summary')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'RECEPTIONIST', 'GUEST')
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  // Return the reservation payment summary.
  async summary(@Param('reservationId') id: string,
    @Req() request: Request & { user?: AuthenticatedUser }) {
    return { data: await this.summaries.forUser(id, request.user) };
  }
}
