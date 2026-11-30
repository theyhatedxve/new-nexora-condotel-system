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
  Query,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { getAllowedOrigins } from '../../auth/auth.config.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../../common/ownership/ownership.service.js';
import {
  ReconcilePaymentDto,
  ReconcileRefundDto,
  ReconciliationListDto,
  ReconciliationPagesDto,
  ReconciliationRequestParamsDto,
  ReconciliationStatusQueryDto,
} from '../dto/reconciliation.dto.js';
import { PaymentReconciliationService } from './payment-reconciliation.service.js';

// @Controller sets the common URL prefix for these routes.
@Controller('payments')
// @Roles lists the account roles allowed to use this route or controller.
@Roles('SUPER_ADMIN')
export class PaymentReconciliationController {
  constructor(private readonly reconciliation: PaymentReconciliationService) {}

  private origin(value: string | undefined) {
    if (!value || !getAllowedOrigins().includes(value))
      throw new ForbiddenException('Request origin is not allowed.');
  }

  // @Get handles HTTP GET requests at the path shown.
  @Get('reconciliation')
  // This @Header tells browsers and caches not to store the response.
  @Header('Cache-Control', 'no-store')
  // This @Header says the response can differ by authorization and browser origin.
  @Header('Vary', 'Authorization, Origin')
  // @Throttle limits how many requests are allowed within the time window.
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async list(
    @Query() query: ReconciliationListDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    return { data: await this.reconciliation.list(query, request.user) };
  }

  @Get('reconciliation/pages')
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async pages(
    @Query() query: ReconciliationPagesDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    return {
      data: await this.reconciliation.pages(
        query,
        request.user,
      ),
    };
  }


  @Get('reconciliation/requests/:requestId')
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  // Look up the saved reconciliation request so staff can recover its outcome.
  async requestStatus(
    @Param() params: ReconciliationRequestParamsDto,
    @Query() query: ReconciliationStatusQueryDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    return {
      data: await this.reconciliation.requestStatus(
        params.requestId,
        query,
        request.user,
      ),
    };
  }

  // @Post handles HTTP POST requests at the path shown.
  @Post(':paymentId/reconcile')
  // @HttpCode(200) returns HTTP 200 OK on success, including for this POST.
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  // Handle reconciliation for a payment record.
  async payment(
    @Param('paymentId') id: string,
    @Body() input: ReconcilePaymentDto,
    @Headers('origin') origin: string | undefined,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    this.origin(origin);
    return { data: await this.reconciliation.payment(id, input, request.user) };
  }

  @Post('refunds/:refundId/reconcile')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  // Handle reconciliation for a refund record.
  async refund(
    @Param('refundId') id: string,
    @Body() input: ReconcileRefundDto,
    @Headers('origin') origin: string | undefined,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    this.origin(origin);
    return { data: await this.reconciliation.refund(id, input, request.user) };
  }
}
