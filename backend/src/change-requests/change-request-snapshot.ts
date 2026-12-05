import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import type { ConfigurationOperation } from './change-request-input.js';

// Capture configuration only: daily housekeeping status must not invalidate a request.
export async function configurationSnapshot(
  tx: Prisma.TransactionClient, operation: ConfigurationOperation,
  targetId: string | null, parentId: string | null,
) {
  const properties = await tx.property.findMany({ select: { id: true }, take: 2 });
  if (properties.length !== 1) throw new NotFoundException('Exactly one property must be configured.');
  const propertyId = properties[0].id;
  if (operation === 'room-type.create' || operation === 'amenity.create') return null;
  if (operation === 'room.create') {
    const parent = await tx.roomType.findFirst({
      where: { id: parentId!, propertyId }, select: { id: true, isActive: true },
    });
    if (!parent) throw new NotFoundException('Room type not found.');
    return parent;
  }
  if (operation.startsWith('room-type.') || operation === 'pricing.update') {
    const record = await tx.roomType.findFirst({
      where: { id: targetId!, propertyId },
      include: { rentalRates: { orderBy: { rentalType: 'asc' } } },
    });
    if (!record) throw new NotFoundException('Room type not found.');
    return record;
  }
  if (operation === 'room.update') {
    const record = await tx.room.findFirst({
      where: { id: targetId!, roomType: { propertyId } },
      select: { id: true, roomNumber: true, roomTypeId: true, floor: true, isActive: true },
    });
    if (!record) throw new NotFoundException('Room not found.');
    return record;
  }
  if (operation === 'amenity.update') {
    const record = await tx.amenity.findUnique({ where: { id: targetId! } });
    if (!record) throw new NotFoundException('Amenity not found.');
    return record;
  }
  const roomType = await tx.roomType.findFirst({
    where: { id: parentId!, propertyId }, select: { id: true, name: true },
  });
  if (!roomType) throw new NotFoundException('Room type not found.');
  if (operation.startsWith('amenity.')) {
    const amenity = await tx.amenity.findUnique({ where: { id: targetId! } });
    if (!amenity) throw new NotFoundException('Amenity not found.');
    return { roomType, amenity, amenities: await tx.roomTypeAmenity.findMany({
      where: { roomTypeId: parentId! },
      include: { amenity: true }, orderBy: { amenityId: 'asc' },
    }) };
  }
  const images = await tx.roomImage.findMany({
    where: { roomTypeId: parentId! }, orderBy: { id: 'asc' },
  });
  if (operation !== 'image.upload' && !images.some((image) => image.id === targetId)) {
    throw new NotFoundException('Image not found.');
  }
  return { roomType, images };
}

export function publicConfiguration(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(publicConfiguration);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => key !== 'filePath')
    .map(([key, entry]) => [key, publicConfiguration(entry)]));
}
