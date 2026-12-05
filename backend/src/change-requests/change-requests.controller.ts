import { Controller, Get, Header, Param, Post, Query, Req, Res, HttpCode, BadRequestException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Roles } from '../common/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../common/ownership/ownership.service.js';
import { ChangeRequestsService } from './change-requests.service.js';
import { ChangeRequestReviewService } from './change-request-review.service.js';

type StaffRequest = Request & { user?: AuthenticatedUser };

@Controller('change-requests')
@Roles('ADMIN', 'SUPER_ADMIN')
export class ChangeRequestsController {
  constructor(private readonly requests: ChangeRequestsService, private readonly review: ChangeRequestReviewService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Req() request: StaffRequest, @Query('page') page = '1', @Query('limit') limit = '20') {
    if (!/^[1-9]\d*$/.test(page) || !/^[1-9]\d*$/.test(limit) ||
      !Number.isSafeInteger(Number(page)) || Number(limit) > 50) {
      throw new BadRequestException('Use a positive page and a limit between 1 and 50.');
    }
    return this.requests.list(request.user, Number(page), Number(limit)).then((data) => ({ data }));
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  async detail(@Param('id') id: string, @Req() request: StaffRequest) {
    return { data: await this.requests.detail(id, request.user) };
  }

  @Get(':id/image')
  async image(@Param('id') id: string, @Req() request: StaffRequest, @Res() response: Response) {
    const buffer = await this.requests.readImage(id, request.user);
    response.setHeader('Content-Type', 'image/webp');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'no-store');
    response.status(200).end(buffer);
  }

  @Post(':id/approve')
  @Header('Cache-Control', 'no-store')
  @HttpCode(200)
  @Roles('SUPER_ADMIN')
  async approve(@Param('id') id: string, @Req() request: StaffRequest) {
    return { data: await this.review.decide(id, request.user, true) };
  }

  @Post(':id/reject')
  @Header('Cache-Control', 'no-store')
  @HttpCode(200)
  @Roles('SUPER_ADMIN')
  async reject(@Param('id') id: string, @Req() request: StaffRequest) {
    return { data: await this.review.decide(id, request.user, false) };
  }
}
