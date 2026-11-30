import {
  Body, Controller, Get, Header, Headers, HttpCode, Patch, Post, Req, Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { AuthenticatedUser } from '../common/ownership/ownership.service.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import {
  requireAuthRealmOrigin, getAuthRealmCookie,
} from '../auth/auth-realm.config.js';
import {
  ChangeMyEmailDto, ChangeMyPasswordDto, UpdateMyProfileDto,
} from './dto/staff-profile.dto.js';
import { StaffProfileService } from './staff-profile.service.js';

type StaffRequest = Request & { user?: AuthenticatedUser };

// @Controller sets the common URL prefix for these routes.
@Controller('staff/profile')
// @Roles lists the account roles allowed to use this route or controller.
@Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'RECEPTIONIST')
// @Throttle limits how many requests are allowed within the time window.
@Throttle({ default: { limit: 30, ttl: 60_000 } })
export class StaffProfileController {
  constructor(private readonly profiles: StaffProfileService) {}

  // Remove the staff refresh cookie after a credential change.
  private clearStaffCookie(response: Response): void {
    const cookie = getAuthRealmCookie('staff');
    response.clearCookie(cookie.name, cookie.options);
  }

  // @Get handles HTTP GET requests at the path shown.
  @Get()
  // This @Header tells browsers and caches not to store the response.
  @Header('Cache-Control', 'no-store')
  // This @Header says the response can differ by authorization and browser origin.
  @Header('Vary', 'Authorization, Origin')
  async read(@Req() request: StaffRequest) {
    return { data: await this.profiles.read(request.user) };
  }

  // @Patch handles HTTP PATCH requests for the fields being updated.
  @Patch()
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  // Check the browser origin before passing the update to the profile service.
  async update(
    @Body() input: UpdateMyProfileDto,
    @Headers('origin') origin: string | undefined,
    @Req() request: StaffRequest,
  ) {
    requireAuthRealmOrigin('staff', origin);
    return { data: await this.profiles.update(input, request.user) };
  }

  // @Post handles HTTP POST requests at the path shown.
  @Post('email')
  // @HttpCode(200) returns HTTP 200 OK on success, including for this POST.
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  // Handle staff email changes.
  async changeEmail(
    @Body() input: ChangeMyEmailDto,
    @Headers('origin') origin: string | undefined,
    @Req() request: StaffRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    requireAuthRealmOrigin('staff', origin);
    const data = await this.profiles.changeEmail(input, request.user);
    this.clearStaffCookie(response);
    return { data };
  }

  @Post('password')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  // Handle staff password changes.
  async changePassword(
    @Body() input: ChangeMyPasswordDto,
    @Headers('origin') origin: string | undefined,
    @Req() request: StaffRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    requireAuthRealmOrigin('staff', origin);
    const data = await this.profiles.changePassword(input, request.user);
    this.clearStaffCookie(response);
    return { data };
  }
}
