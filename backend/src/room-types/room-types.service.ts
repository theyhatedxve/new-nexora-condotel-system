import { remainingReservationWhere } from '../common/inventory/reservation-window.js';
import { publicFields, staffFields } from './room-type-projection.js';
import { synchronizeNightlyRate } from './rental-rates.persistence.js';

import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import type { CreateRoomTypeDto } from './dto/create-room-type.dto.js';
import type { UpdateRoomTypeDto } from './dto/update-room-type.dto.js';

import { RoomRateCapacityService } from '../common/validation/room-rate-capacity.service.js';

import {
  withInventoryWrite,
  assertInventoryCommitments,
} from '../reservations/inventory/inventory-write.js';

import type { AuthenticatedUser } from '../common/ownership/ownership.service.js';
import type { Prisma } from '../generated/prisma/client.js';

@Injectable()
export class RoomTypesService {
  constructor(
  private readonly prisma: PrismaService,
  private readonly rateCapacity: RoomRateCapacityService,
) {}

  // Only the approved single property is supported.
  private async getPropertyId(db: Prisma.TransactionClient = this.prisma): Promise<string> {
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

    async findAllForStaff(
      actor: AuthenticatedUser | undefined,
    ) {
      if (!actor?.id || !actor.role) {
        throw new UnauthorizedException(
          'Authentication required.',
        );
      }

      if (
        actor.role !== 'SUPER_ADMIN' &&
        actor.role !== 'ADMIN' &&
        actor.role !== 'MANAGER'
      ) {
        throw new ForbiddenException(
          'Room management permission is required.',
        );
      }

      const propertyId = await this.getPropertyId();

      return this.prisma.roomType.findMany({
        where: { propertyId },
        select: {
          id: true,
          name: true,
          description: true,
          capacity: true,
          baseRateCentavos: true,
          isActive: true,
        },
        orderBy: [
          { name: 'asc' },
          { id: 'asc' },
        ],
      });
    }

  // Public results never include inactive room types.
  async findAll() {
    const propertyId = await this.getPropertyId();

    return this.prisma.roomType.findMany({
      where: {
        propertyId,
        isActive: true,
      },
      select: publicFields,
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const propertyId = await this.getPropertyId();

    const roomType = await this.prisma.roomType.findFirst({
      where: {
        id,
        propertyId,
        isActive: true,
      },
      select: publicFields,
    });

    if (!roomType) {
      throw new NotFoundException('Room type not found.');
    }

    return roomType;
  }

  async create(dto: CreateRoomTypeDto, db: PrismaService | Prisma.TransactionClient = this.prisma) {
    const propertyId = await this.getPropertyId(db);
    const name = dto.name.trim();
    this.rateCapacity.validateRoomType({
      baseRateCentavos: dto.baseRateCentavos,
      capacity: dto.capacity,
    });
    if (!name) throw new BadRequestException('Room type name is required.');

    try {
      const create = async (tx: Prisma.TransactionClient) => {
        const created = await tx.roomType.create({
          data: {
            propertyId,
            name,
            description: dto.description?.trim() || null,
            capacity: dto.capacity,
            includedOccupancy: dto.capacity,
            baseRateCentavos: dto.baseRateCentavos,
            isActive: true,
          },
          select: staffFields,
        });
        await synchronizeNightlyRate(tx, created.id, dto.baseRateCentavos);
        return created;
      };
      return '$transaction' in db ? await db.$transaction(create) : await create(db);
    } catch (error) {
      this.handleDatabaseError(error);
    }
  }

  async update(id: string, dto: UpdateRoomTypeDto, db: PrismaService | Prisma.TransactionClient = this.prisma) {
    const propertyId = await this.getPropertyId(db);

    if (dto.baseRateCentavos !== undefined) {
    this.rateCapacity.validateBaseRate(
        dto.baseRateCentavos,
    );
    }

    if (dto.capacity !== undefined) {
    this.rateCapacity.validateCapacity(
        dto.capacity,
    );
    }

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'At least one field must be provided.',
      );
    }

    const name =
      dto.name === undefined
        ? undefined
        : dto.name.trim();

    if (name === '') {
      throw new BadRequestException(
        'Room type name is required.',
      );
    }

    try {
      // A transaction keeps the existing-record lookup,
      // booking checks, and update together.
      return await withInventoryWrite(db, async (tx) => {
        const existing = await tx.roomType.findFirst({
          where: { id, propertyId },
          select: {
            id: true,
            capacity: true,
            includedOccupancy: true,
            updatedAt: true,
            isActive: true,
          },
        });

        if (!existing) {
          throw new NotFoundException(
            'Room type not found.',
          );
        }

        const isReducingCapacity =
          dto.capacity !== undefined &&
          dto.capacity < existing.capacity;

        const isDeactivating =
          dto.isActive === false && existing.isActive;

        if (isReducingCapacity || isDeactivating) {
          const protectedReservations =
            await tx.reservation.findMany({
              where: {
                roomTypeId: id,
                status: {
                  in: [
                    'PENDING',
                    'CONFIRMED',
                    'CHECKED_IN',
                  ],
                },
                OR: [
                  { status: 'CHECKED_IN' },
                  remainingReservationWhere(),
                ],
              },
              select: { guestCount: true },
            });

          if (
            isDeactivating &&
            protectedReservations.length > 0
          ) {
            throw new ConflictException(
              'Cannot deactivate a room type with active or upcoming reservations.',
            );
          }

          if (
            isReducingCapacity &&
            protectedReservations.some(
              (reservation) =>
                reservation.guestCount > dto.capacity!,
            )
          ) {
            throw new ConflictException(
              'New capacity is below an existing reservation guest count.',
            );
          }
        }

        const result = await tx.roomType.update({
          where: {
            id,
          },
          data: {
            name,
            description:
              dto.description === undefined
                ? undefined
                : dto.description?.trim() || null,
            capacity: dto.capacity,
            includedOccupancy: dto.capacity === undefined
              ? undefined
              : Math.min(existing.includedOccupancy ?? existing.capacity, dto.capacity),
            updatedAt: new Date(Math.max(Date.now(), existing.updatedAt.getTime() + 1)),
            baseRateCentavos: dto.baseRateCentavos,
            isActive: dto.isActive,
          },
          select: staffFields,
        });

        if (dto.baseRateCentavos !== undefined) {
          await synchronizeNightlyRate(tx, id, dto.baseRateCentavos);
        }

        if (isReducingCapacity || isDeactivating) {
          await assertInventoryCommitments(tx, [id]);
        }

        return result;
      });
    } catch (error) {
      this.handleDatabaseError(error);
    }
  }

  private handleDatabaseError(error: unknown): never {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'A room type with this name already exists.',
      );
    }

    throw error;
  }
}
