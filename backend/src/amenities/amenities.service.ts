import { amenityFields } from './amenity-projection.js';
import {
  normalizeAmenityName,
  normalizeAmenityDescription,
  handleAmenityDatabaseError,
} from './amenity-validation.js';

import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import type { CreateAmenityDto } from './dto/create-amenity.dto.js';
import type { UpdateAmenityDto } from './dto/update-amenity.dto.js';
import type { Prisma } from '../generated/prisma/client.js';

@Injectable()
export class AmenitiesService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureUniqueName(
    name: string,
    excludeId?: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const amenities = await db.amenity.findMany({
      select: { id: true, name: true },
    });

    const normalized = name.toLowerCase();

    const duplicate = amenities.some(
      (amenity) =>
        amenity.id !== excludeId &&
        amenity.name.toLowerCase() === normalized,
    );

    if (duplicate) {
      throw new ConflictException(
        'An amenity with this name already exists.',
      );
    }
  }

  private async propertyId(db: Prisma.TransactionClient = this.prisma): Promise<string> {
    const properties = await db.property.findMany({
      select: { id: true },
      take: 2,
    });

    if (properties.length !== 1) {
      throw new InternalServerErrorException(
        'Exactly one property must be configured.',
      );
    }

    return properties[0].id;
  }

  private async requireRoomType(
    roomTypeId: string,
    publicOnly: boolean,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const propertyId = await this.propertyId(db);

    const roomType = await db.roomType.findFirst({
      where: {
        id: roomTypeId,
        propertyId,
        ...(publicOnly ? { isActive: true } : {}),
      },
      select: { id: true },
    });

    if (!roomType) {
      throw new NotFoundException('Room type not found.');
    }
  }

  async findAll() {
    return this.prisma.amenity.findMany({
      select: amenityFields,
      orderBy: { name: 'asc' },
    });
  }

  async create(dto: CreateAmenityDto, db: Prisma.TransactionClient = this.prisma) {
    const name = normalizeAmenityName(dto.name);

    await this.ensureUniqueName(name, undefined, db);

    try {
      return await db.amenity.create({
        data: {
          name,
          description: normalizeAmenityDescription(dto.description),
        },
        select: amenityFields,
      });
    } catch (error) {
      handleAmenityDatabaseError(error);
    }
  }

  async update(id: string, dto: UpdateAmenityDto, db: Prisma.TransactionClient = this.prisma) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'At least one field must be provided.',
      );
    }

    const existing = await db.amenity.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Amenity not found.');
    }

    const name =
      dto.name === undefined
        ? undefined
        : normalizeAmenityName(dto.name);

    if (name !== undefined) {
      await this.ensureUniqueName(name, id, db);
    }

    try {
      return await db.amenity.update({
        where: { id },
        data: {
          name,
          description:
            dto.description === undefined
              ? undefined
              : normalizeAmenityDescription(dto.description),
        },
        select: amenityFields,
      });
    } catch (error) {
      handleAmenityDatabaseError(error);
    }
  }

  async findRoomTypeAmenities(roomTypeId: string) {
    await this.requireRoomType(roomTypeId, true);

    const links = await this.prisma.roomTypeAmenity.findMany({
      where: { roomTypeId },
      select: {
        amenity: {
          select: amenityFields,
        },
      },
    });

    return links
      .map((link) => link.amenity)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async attach(roomTypeId: string, amenityId: string, db: Prisma.TransactionClient = this.prisma) {
    await this.requireRoomType(roomTypeId, false, db);

    const amenity = await db.amenity.findUnique({
      where: { id: amenityId },
      select: amenityFields,
    });

    if (!amenity) {
      throw new NotFoundException('Amenity not found.');
    }

    try {
      await db.roomTypeAmenity.create({
        data: {
          roomTypeId,
          amenityId,
        },
      });
    } catch (error) {
      handleAmenityDatabaseError(error);
    }

    return amenity;
  }

  async detach(
    roomTypeId: string,
    amenityId: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    await this.requireRoomType(roomTypeId, false, db);

    const deleted = await db.roomTypeAmenity.deleteMany({
      where: {
        roomTypeId,
        amenityId,
      },
    });

    if (deleted.count === 0) {
      throw new NotFoundException(
        'Amenity association not found.',
      );
    }
  }
}
