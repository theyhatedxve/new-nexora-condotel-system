import { ConflictException, Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../common/ownership/ownership.service.js';
import { withInventoryWrite } from '../reservations/inventory/inventory-write.js';
import { RoomTypesService } from '../room-types/room-types.service.js';
import { RoomsService } from '../rooms/rooms.service.js';
import { RentalPricingService } from '../room-types/rental-pricing.service.js';
import { AmenitiesService } from '../amenities/amenities.service.js';
import { RoomImagesService } from '../room-images/room-images.service.js';
import type { CreateRoomTypeDto } from '../room-types/dto/create-room-type.dto.js';
import type { UpdateRoomTypeDto } from '../room-types/dto/update-room-type.dto.js';
import type { CreateRoomDto } from '../rooms/dto/create-room.dto.js';
import type { UpdateRoomDto } from '../rooms/dto/update-room.dto.js';
import type { CreateAmenityDto } from '../amenities/dto/create-amenity.dto.js';
import type { UpdateAmenityDto } from '../amenities/dto/update-amenity.dto.js';
import type { UpdateRoomImageDto } from '../room-images/dto/update-room-image.dto.js';
import type { SaveRentalPricingDto } from '../room-types/dto/rental-pricing.dto.js';
import { ChangeRequestsService } from './change-requests.service.js';
import type { ConfigurationOperation } from './change-request-input.js';
import { configurationSnapshot } from './change-request-snapshot.js';

@Injectable()
export class ChangeRequestReviewService {
  constructor(
    private readonly requests: ChangeRequestsService,
    private readonly roomTypes: RoomTypesService,
    private readonly rooms: RoomsService,
    private readonly pricing: RentalPricingService,
    private readonly amenities: AmenitiesService,
    private readonly images: RoomImagesService,
  ) {}

  async decide(id: string, identity: AuthenticatedUser | undefined, approve: boolean) {
    const result = await withInventoryWrite(this.requests.prisma, async (tx) => {
      await this.requests.authorize(tx, identity, ['SUPER_ADMIN']);
      const record = await this.requests.find(tx, id, identity);
      if (record.status !== 'PENDING') throw new ConflictException('This request has already been reviewed.');
      const input = JSON.parse(record.requestedJson) as Record<string, unknown>;
      let removeFile: string | undefined;
      if (approve) {
        await this.requests.authorize(tx, { id: record.requestedByUserId, role: 'ADMIN' }, ['ADMIN']);
        const current = await configurationSnapshot(tx, record.operation as ConfigurationOperation, record.targetId, record.parentId);
        if (JSON.stringify(current) !== record.beforeJson) {
          throw new ConflictException('The configuration changed since submission. Reject this request and ask for a new one.');
        }
        // Explicit dispatch preserves each domain service's existing validations.
        switch (record.operation as ConfigurationOperation) {
          case 'room-type.create': await this.roomTypes.create(input as unknown as CreateRoomTypeDto, tx); break;
          case 'room-type.update': await this.roomTypes.update(record.targetId!, input as UpdateRoomTypeDto, tx); break;
          case 'room.create': await this.rooms.create(input as unknown as CreateRoomDto, tx); break;
          case 'room.update': await this.rooms.update(record.targetId!, input as UpdateRoomDto, tx); break;
          case 'pricing.update': await this.pricing.save(record.targetId!, input as unknown as SaveRentalPricingDto, identity, tx); break;
          case 'amenity.create': await this.amenities.create(input as unknown as CreateAmenityDto, tx); break;
          case 'amenity.update': await this.amenities.update(record.targetId!, input as UpdateAmenityDto, tx); break;
          case 'amenity.attach': await this.amenities.attach(record.parentId!, input.amenityId as string, tx); break;
          case 'amenity.detach': await this.amenities.detach(record.parentId!, record.targetId!, tx); break;
          case 'image.upload':
            await this.images.insertStoredImage(record.parentId!, input.filePath as string,
              input.altText as string | undefined, input.displayOrder as number, tx);
            break;
          case 'image.update': await this.images.update(record.parentId!, record.targetId!, input as UpdateRoomImageDto, tx); break;
          case 'image.remove': removeFile = await this.images.removeRecord(record.parentId!, record.targetId!, tx); break;
          default: throw new ConflictException('Unsupported configuration request.');
        }
      } else if (record.operation === 'image.upload') {
        removeFile = input.filePath as string;
      }
      const request = await this.requests.finish(tx, record, identity!.id, approve ? 'APPROVED' : 'REJECTED');
      return { request, removeFile };
    });
    if (result.removeFile) await this.requests.cleanupFile(result.removeFile);
    return result.request;
  }
}
