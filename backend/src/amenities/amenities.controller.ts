
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';

import { Public } from '../common/decorators/public.decorator.js';
import { ConfigurationChange } from '../change-requests/change-request.interceptor.js';
import {
  Roles,
  USER_ROLES,
} from '../common/decorators/roles.decorator.js';

import { AmenitiesService } from './amenities.service.js';
import { CreateAmenityDto } from './dto/create-amenity.dto.js';
import { UpdateAmenityDto } from './dto/update-amenity.dto.js';

@Controller('amenities')
export class AmenitiesController {
  constructor(
    private readonly amenitiesService: AmenitiesService,
  ) {}

  @Public()
  @Get()
  async findAll() {
    return {
      data: await this.amenitiesService.findAll(),
    };
  }

  @Roles(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.MANAGER)
  @Post()
  @ConfigurationChange('amenity.create')
  @HttpCode(201)
  async create(@Body() dto: CreateAmenityDto) {
    return {
      data: await this.amenitiesService.create(dto),
    };
  }

  @Roles(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.MANAGER)
  @Patch(':id')
  @ConfigurationChange('amenity.update')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAmenityDto,
  ) {
    return {
      data: await this.amenitiesService.update(id, dto),
    };
  }
}
