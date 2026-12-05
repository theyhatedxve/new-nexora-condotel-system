import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateRoomTypeDto } from '../room-types/dto/create-room-type.dto.js';
import { UpdateRoomTypeDto } from '../room-types/dto/update-room-type.dto.js';
import { CreateRoomDto } from '../rooms/dto/create-room.dto.js';
import { UpdateRoomDto } from '../rooms/dto/update-room.dto.js';
import { CreateAmenityDto } from '../amenities/dto/create-amenity.dto.js';
import { UpdateAmenityDto } from '../amenities/dto/update-amenity.dto.js';
import { AttachAmenityDto } from '../amenities/dto/attach-amenity.dto.js';
import { SaveRentalPricingDto } from '../room-types/dto/rental-pricing.dto.js';
import { UpdateRoomImageDto } from '../room-images/dto/update-room-image.dto.js';

const inputTypes = {
  'room-type.create': CreateRoomTypeDto,
  'room-type.update': UpdateRoomTypeDto,
  'room.create': CreateRoomDto,
  'room.update': UpdateRoomDto,
  'pricing.update': SaveRentalPricingDto,
  'amenity.create': CreateAmenityDto,
  'amenity.update': UpdateAmenityDto,
  'amenity.attach': AttachAmenityDto,
  'amenity.detach': null,
  'image.upload': null,
  'image.update': UpdateRoomImageDto,
  'image.remove': null,
} as const;

export type ConfigurationOperation = keyof typeof inputTypes;
export const CHANGE_OPERATION = 'configuration-operation';

const pipe = new ValidationPipe({
  whitelist: true, forbidNonWhitelisted: true, transform: true,
});

export async function configurationInput(operation: ConfigurationOperation, body: unknown) {
  const metatype = inputTypes[operation];
  if (!(operation in inputTypes)) throw new BadRequestException('Unsupported configuration change.');
  if (operation === 'image.upload') {
    const value = (body ?? {}) as Record<string, unknown>;
    if (Object.keys(value).some((key) => !['altText', 'displayOrder'].includes(key)) ||
      (value.altText !== undefined && (typeof value.altText !== 'string' || value.altText.length > 300))) {
      throw new BadRequestException('Invalid image upload fields.');
    }
    const order = value.displayOrder ?? '0';
    if (typeof order !== 'string' || !/^(0|[1-9]\d*)$/.test(order) || Number(order) > 2147483647) {
      throw new BadRequestException('Invalid display order.');
    }
    return { altText: value.altText, displayOrder: Number(order) };
  }
  if (!metatype) {
    if (body && Object.keys(body).length) throw new BadRequestException('Unexpected request fields.');
    return {};
  }
  const input = await pipe.transform(body, { type: 'body', metatype });
  if (!input || !Object.keys(input).length) throw new BadRequestException('At least one field is required.');
  return input as Record<string, unknown>;
}
