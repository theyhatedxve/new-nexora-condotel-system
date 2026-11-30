import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';

import { Roles } from '../common/decorators/roles.decorator.js';
import { getAllowedOrigins } from '../auth/auth.config.js';
import { requireAuthRealmOrigin } from '../auth/auth-realm.config.js';
import { UsersService } from './users.service.js';

import {
  CreateStaffUserDto,
  StaffListQueryDto,
  StaffVersionDto,
  UpdateStaffUserDto,
} from './dto/staff-user.dto.js';

import type { Request } from 'express';
import type {
  AuthenticatedUser,
} from '../common/ownership/ownership.service.js';

type StaffRequest = Request & {
  user?: AuthenticatedUser;
};

// @Controller sets the common URL prefix for these routes.
@Controller('staff/users')
// @Roles lists the account roles allowed to use this route or controller.
@Roles('SUPER_ADMIN', 'ADMIN')
// @Throttle limits how many requests are allowed within the time window.
@Throttle({
  default: { limit: 30, ttl: 60_000 },
})
export class UsersController {
  constructor(private readonly users: UsersService) {}

  // Reject account changes from origins outside the staff allowlist.
  private requireOrigin(origin: string | undefined): void {
    if (!origin || !getAllowedOrigins().includes(origin)) {
      throw new ForbiddenException(
        'Request origin is not allowed.',
      );
    }
  }

  // @Get handles HTTP GET requests at the path shown.
  @Get()
  // This @Header tells browsers and caches not to store the response.
  @Header('Cache-Control', 'no-store')
  // This @Header says the response can differ by authorization and browser origin.
  @Header('Vary', 'Authorization, Origin')
  async list(
    @Query() query: StaffListQueryDto,
    @Req() request: StaffRequest,
  ) {
    return {
      data: await this.users.list(query, request.user),
    };
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  async read(
    @Param('id') id: string,
    @Req() request: StaffRequest,
  ) {
    return {
      data: await this.users.read(id, request.user),
    };
  }

  // @Post handles HTTP POST requests at the path shown.
  @Post()
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  @Throttle({
    default: { limit: 5, ttl: 60_000 },
  })
  async create(
    @Body() input: CreateStaffUserDto,
    @Headers('origin') origin: string | undefined,
    @Req() request: StaffRequest,
  ) {
    this.requireOrigin(origin);

    return {
      data: await this.users.create(input, request.user),
    };
  }

  // @Patch handles HTTP PATCH requests for the fields being updated.
  @Patch(':id')
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  @Throttle({
    default: { limit: 10, ttl: 60_000 },
  })
  // Pass the target staff ID and validated changes to the service.
  async update(
    @Param('id') id: string,
    @Body() input: UpdateStaffUserDto,
    @Headers('origin') origin: string | undefined,
    @Req() request: StaffRequest,
  ) {
    this.requireOrigin(origin);

    return {
      data: await this.users.update(id, input, request.user),
    };
  }

  @Post(':id/reset-password')
  // @HttpCode(200) returns HTTP 200 OK on success, including for this POST.
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  // Handle a password reset for another staff account.
  async resetPassword(
    @Param('id') id: string,
    @Body() input: StaffVersionDto,
    @Headers('origin') origin: string | undefined,
    @Req() request: StaffRequest,
  ) {
    requireAuthRealmOrigin('staff', origin);
    return {
      data: await this.users.resetDefaultPassword(id, input, request.user),
    };
  }

  @Post(':id/invitation')
  @Header('Cache-Control', 'no-store')
  @Header('Vary', 'Authorization, Origin')
  @Throttle({
    default: { limit: 3, ttl: 60_000 },
  })
  async resendInvitation(
    @Param('id') id: string,
    @Body() input: StaffVersionDto,
    @Headers('origin') origin: string | undefined,
    @Req() request: StaffRequest,
  ) {
    this.requireOrigin(origin);

    return {
      data: await this.users.resendInvitation(
        id,
        input,
        request.user,
      ),
    };
  }
}
