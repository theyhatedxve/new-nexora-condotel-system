import {
  Body,
  Controller,
  ForbiddenException,
  Header,
  Headers,
  HttpCode,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';

import { Public } from '../common/decorators/public.decorator.js';
import { getAllowedOrigins } from './auth.config.js';
import {
  ChangeTemporaryPasswordDto,
  SetupStaffPasswordDto,
} from './dto/staff-password.dto.js';
import { StaffPasswordService } from './staff-password.service.js';

// @Controller sets the common URL prefix for these routes.
@Controller('auth/staff')
// @Public allows the request without a signed-in session. The handler still checks its own proof.
@Public()
// @Throttle limits how many requests are allowed within the time window.
@Throttle({
  default: { limit: 5, ttl: 60_000 },
})
export class StaffPasswordController {
  constructor(
    private readonly staffPasswords: StaffPasswordService,
  ) {}

  // Check the staff origin even though the user has no active session yet.
  private requireOrigin(origin: string | undefined): void {
    if (!origin || !getAllowedOrigins().includes(origin)) {
      throw new ForbiddenException(
        'Request origin is not allowed.',
      );
    }
  }

  // @Post handles HTTP POST requests at the path shown.
  @Post('setup-password')
  // @HttpCode(200) returns HTTP 200 OK on success, including for this POST.
  @HttpCode(200)
  // This @Header tells browsers and caches not to store the response.
  @Header('Cache-Control', 'no-store')
  // Handle password setup from an invitation.
  async setupPassword(
    @Body() input: SetupStaffPasswordDto,
    @Headers('origin') origin: string | undefined,
  ) {
    this.requireOrigin(origin);

    return {
      data: await this.staffPasswords.setupPassword(input),
    };
  }

  @Post('change-temporary-password')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  // Handle temporary password replacement.
  async changeTemporaryPassword(
    @Body() input: ChangeTemporaryPasswordDto,
    @Headers('origin') origin: string | undefined,
  ) {
    this.requireOrigin(origin);

    return {
      data: await this.staffPasswords.changeTemporaryPassword(input),
    };
  }
}
