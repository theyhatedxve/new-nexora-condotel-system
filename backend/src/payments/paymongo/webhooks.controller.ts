import { Controller, Header, Headers, HttpCode, Post, Req, type RawBodyRequest } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../../common/decorators/public.decorator.js';
import { PaymongoWebhookService } from './paymongo-webhook.service.js';

// @Controller sets the common URL prefix for these routes.
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooks: PaymongoWebhookService) {}

  // @Public allows the request without a signed-in session. The handler still checks its own proof.
  @Public()
  // @Post handles HTTP POST requests at the path shown.
  @Post('paymongo')
  // @HttpCode(200) returns HTTP 200 OK on success, including for this POST.
  @HttpCode(200)
  // This @Header tells browsers and caches not to store the response.
  @Header('Cache-Control', 'no-store')
  // @Throttle limits how many requests are allowed within the time window.
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  // Pass the raw PayMongo request and signature to verification.
  // Forward the original bytes so signature verification uses the content PayMongo signed.
  async paymongo(@Req() request: RawBodyRequest<Request>, @Headers('paymongo-signature') signature: unknown) {
    return { data: await this.webhooks.handle(request.rawBody, signature) };
  }
}
