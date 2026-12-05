import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import type { Request } from 'express';
import { createIsolatedTestDatabase, type IsolatedTestDatabase } from '../../test/helpers/isolated-database.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import type { AuthenticatedUser } from '../common/ownership/ownership.service.js';
import { ImageStorageService } from '../room-images/image-storage.service.js';
import { ChangeRequestsModule } from './change-requests.module.js';

let database: IsolatedTestDatabase;
let app: INestApplication;
const identities = new Map<string, AuthenticatedUser>();
const files = new Map<string, Buffer>();
let admin: AuthenticatedUser;
let otherAdmin: AuthenticatedUser;
let superAdmin: AuthenticatedUser;
let manager: AuthenticatedUser;
let propertyId: string;
const testOrigin = 'http://localhost:5173';
let previousAllowedOrigins: string | undefined;

function db() { return database.prisma; }
function client() { return request(app.getHttpServer()); }
function as(user: AuthenticatedUser) { return { 'x-test-user': user.id }; }

async function fixture() {
  return db().roomType.create({ data: {
    propertyId, name: randomUUID(), capacity: 2, baseRateCentavos: 100_000,
  } });
}

async function staff(roleName: string) {
  const role = await db().role.upsert({ where: { name: roleName }, create: { name: roleName }, update: {} });
  const user = await db().user.create({ data: {
    name: 'Synthetic ' + roleName, email: randomUUID() + '@example.invalid',
    roleId: role.id, passwordHash: 'unused-test-hash', status: 'ACTIVE',
  } });
  const identity = { id: user.id, email: user.email, role: roleName };
  identities.set(user.id, identity);
  return identity;
}

describe('Admin configuration approval HTTP boundary', () => {
  beforeAll(async () => {
    previousAllowedOrigins = process.env.AUTH_ALLOWED_ORIGINS;
    process.env.AUTH_ALLOWED_ORIGINS = testOrigin;
    database = await createIsolatedTestDatabase();
    propertyId = (await db().property.create({ data: {
      name: 'Synthetic approval property', address: 'Test', city: 'Test', province: 'Test',
    } })).id;
    admin = await staff('ADMIN');
    otherAdmin = await staff('ADMIN');
    superAdmin = await staff('SUPER_ADMIN');
    manager = await staff('MANAGER');
    const module = await Test.createTestingModule({ imports: [ChangeRequestsModule] })
      .overrideProvider(PrismaService).useValue(db())
      .overrideProvider(ImageStorageService).useValue({
        save: async (buffer: Buffer) => { const key = randomUUID() + '.webp'; files.set(key, buffer); return key; },
        read: async (key: string) => { if (!files.has(key)) throw new Error('File not found'); return files.get(key); },
        remove: async (key: string) => { files.delete(key); },
      }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    // Synthetic authentication only; retain the real RolesGuard and service account checks.
    app.useGlobalGuards({ canActivate(context) {
      const req = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
      req.user = identities.get(req.get('x-test-user') ?? '');
      return true;
    } }, new RolesGuard(module.get(Reflector)));
    await app.init();
  }, 60_000);

  afterAll(async () => {
    try { await app?.close(); await database?.dispose(); }
    finally {
      if (previousAllowedOrigins === undefined) delete process.env.AUTH_ALLOWED_ORIGINS;
      else process.env.AUTH_ALLOWED_ORIGINS = previousAllowedOrigins;
    }
  });

  it('queues a direct Admin API edit and applies it only once after approval', async () => {
    const type = await fixture();
    const submitted = await client().patch(`/api/room-types/${type.id}`).set(as(admin))
      .send({ name: 'Approved ' + type.name, baseRateCentavos: 150_000 }).expect(202);
    const id = submitted.body.data.id;
    expect(submitted.body.data.status).toBe('PENDING');
    expect((await db().roomType.findUniqueOrThrow({ where: { id: type.id } })).baseRateCentavos).toBe(100_000);
    await client().post(`/api/change-requests/${id}/approve`).set(as(admin)).expect(403);
    await client().get(`/api/change-requests/${id}`).set(as(otherAdmin)).expect(404);
    await client().post(`/api/change-requests/${id}/approve`).set(as(superAdmin)).expect(200);
    expect((await db().roomType.findUniqueOrThrow({ where: { id: type.id } })).baseRateCentavos).toBe(150_000);
    expect(await db().rentalRate.findUniqueOrThrow({ where: {
      roomTypeId_rentalType: { roomTypeId: type.id, rentalType: 'NIGHTLY' },
    } })).toMatchObject({ rateCentavos: 150_000 });
    await client().post(`/api/change-requests/${id}/approve`).set(as(superAdmin)).expect(409);
    expect(await db().auditLog.count({ where: { action: 'configuration.approved', entityId: id } })).toBe(1);
  });

  it('rejects without modifying live data and preserves direct Manager/Super Admin saves', async () => {
    const type = await fixture();
    const pending = await client().patch(`/api/room-types/${type.id}`).set(as(admin)).send({ name: 'Pending' }).expect(202);
    await client().post(`/api/change-requests/${pending.body.data.id}/reject`).set(as(superAdmin)).expect(200);
    expect((await db().roomType.findUniqueOrThrow({ where: { id: type.id } })).name).toBe(type.name);
    for (const actor of [manager, superAdmin]) {
      const name = randomUUID();
      await client().patch(`/api/room-types/${type.id}`).set(as(actor)).send({ name }).expect(200);
      expect((await db().roomType.findUniqueOrThrow({ where: { id: type.id } })).name).toBe(name);
    }
    await client().get('/api/change-requests').set(as(manager)).expect(403);
  });

  it('rejects stale configuration and disabled original requesters', async () => {
    const type = await fixture();
    const pending = await client().patch(`/api/room-types/${type.id}`).set(as(admin)).send({ name: 'Stale' }).expect(202);
    await client().patch(`/api/room-types/${type.id}`).set(as(manager)).send({ name: randomUUID() }).expect(200);
    await client().post(`/api/change-requests/${pending.body.data.id}/approve`).set(as(superAdmin)).expect(409);
    const current = await fixture();
    const blocked = await client().patch(`/api/room-types/${current.id}`).set(as(otherAdmin)).send({ name: 'Blocked' }).expect(202);
    await db().user.update({ where: { id: otherAdmin.id }, data: { status: 'DISABLED' } });
    try {
      await client().post(`/api/change-requests/${blocked.body.data.id}/approve`).set(as(superAdmin)).expect(401);
      expect((await db().changeRequest.findUniqueOrThrow({ where: { id: blocked.body.data.id } })).status).toBe('PENDING');
    } finally {
      await db().user.update({ where: { id: otherAdmin.id }, data: { status: 'ACTIVE' } });
    }
  });

  it('rolls back the live mutation if the approval audit cannot be written', async () => {
    const type = await fixture();
    const pending = await client().patch(`/api/room-types/${type.id}`).set(as(admin)).send({ name: 'Rollback' }).expect(202);
    await db().$executeRawUnsafe(`CREATE TRIGGER fail_approval_audit BEFORE INSERT ON AuditLog WHEN NEW.action = 'configuration.approved' BEGIN SELECT RAISE(ABORT, 'synthetic audit failure'); END`);
    try {
      await client().post(`/api/change-requests/${pending.body.data.id}/approve`).set(as(superAdmin)).expect(500);
      expect((await db().roomType.findUniqueOrThrow({ where: { id: type.id } })).name).toBe(type.name);
      expect((await db().changeRequest.findUniqueOrThrow({ where: { id: pending.body.data.id } })).status).toBe('PENDING');
    } finally {
      await db().$executeRawUnsafe('DROP TRIGGER fail_approval_audit');
    }
  });

  it('keeps uploads private while pending and cleans rejected uploads', async () => {
    const type = await fixture();
    const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'navy' } }).png().toBuffer();
    const pending = await client().post(`/api/room-types/${type.id}/images`).set(as(admin))
      .field('altText', 'New room photo').attach('file', png, 'room.png').expect(202);
    const id = pending.body.data.id;
    expect(await db().roomImage.count({ where: { roomTypeId: type.id } })).toBe(0);
    expect(files.size).toBe(1);
    await client().get(`/api/change-requests/${id}/image`).set(as(otherAdmin)).expect(404);
    await client().get(`/api/change-requests/${id}/image`).set(as(superAdmin)).expect(200).expect('Content-Type', /image\/webp/);
    await client().post(`/api/change-requests/${id}/reject`).set(as(superAdmin)).expect(200);
    expect(files.size).toBe(0);
    expect(await db().roomImage.count({ where: { roomTypeId: type.id } })).toBe(0);
  });

  it('validates intercepted inputs and queues delete endpoints as 202 instead of 204', async () => {
    const type = await fixture();
    await client().patch(`/api/room-types/${type.id}`).set(as(admin)).send({ capacity: -1 }).expect(400);
    await client().patch(`/api/room-types/${type.id}`).set(as(admin)).send({ unknown: 'field' }).expect(400);
    const amenity = await db().amenity.create({ data: { name: randomUUID() } });
    await db().roomTypeAmenity.create({ data: { roomTypeId: type.id, amenityId: amenity.id } });
    const pending = await client().delete(`/api/room-types/${type.id}/amenities/${amenity.id}`).set(as(admin)).expect(202);
    expect(await db().roomTypeAmenity.count({ where: { roomTypeId: type.id } })).toBe(1);
    await client().post(`/api/change-requests/${pending.body.data.id}/approve`).set(as(superAdmin)).expect(200);
    expect(await db().roomTypeAmenity.count({ where: { roomTypeId: type.id } })).toBe(0);
  });

  it('queues room creation and metadata while housekeeping status stays immediate', async () => {
    const type = await fixture();
    const number = randomUUID().slice(0, 20);
    const creation = await client().post('/api/rooms').set(as(admin))
      .send({ roomNumber: number, roomTypeId: type.id }).expect(202);
    expect(await db().room.count({ where: { roomNumber: number } })).toBe(0);
    await client().post(`/api/change-requests/${creation.body.data.id}/approve`).set(as(superAdmin)).expect(200);
    const room = await db().room.findUniqueOrThrow({ where: { roomNumber: number } });
    const edit = await client().patch(`/api/rooms/${room.id}`).set(as(admin)).send({ floor: 'Second' }).expect(202);
    await client().patch(`/api/rooms/${room.id}/status`).set(as(admin))
      .send({ status: 'CLEANING', expectedStatus: 'READY' }).expect(200);
    await client().post(`/api/change-requests/${edit.body.data.id}/approve`).set(as(superAdmin)).expect(200);
    expect(await db().room.findUniqueOrThrow({ where: { id: room.id } })).toMatchObject({ floor: 'Second', status: 'CLEANING' });
  });

  it('queues all rental rates and retains pricing origin protection', async () => {
    const type = await fixture();
    const read = await client().get(`/api/room-types/${type.id}/pricing`).set(as(admin)).expect(200);
    const input = {
      updatedAt: read.body.data.updatedAt, includedOccupancy: 1,
      rates: ['HOURLY', 'NIGHTLY', 'WEEKLY', 'MONTHLY'].map((rentalType) => ({
        rentalType, rateCentavos: 200_000, extraPersonFeeCentavos: 1000, isActive: true,
      })),
    };
    await client().put(`/api/room-types/${type.id}/pricing`).set(as(admin)).send(input).expect(403);
    const pending = await client().put(`/api/room-types/${type.id}/pricing`).set(as(admin))
      .set('Origin', testOrigin).send(input).expect(202);
    expect(await db().roomType.findUniqueOrThrow({ where: { id: type.id } })).toMatchObject({ baseRateCentavos: 100_000 });
    await client().post(`/api/change-requests/${pending.body.data.id}/approve`).set(as(superAdmin)).expect(200);
    expect(await db().rentalRate.count({ where: { roomTypeId: type.id, rateCentavos: 200_000 } })).toBe(4);
  });

  it('rechecks new reservations at approval rather than trusting submission-time availability', async () => {
    const type = await fixture();
    const pending = await client().patch(`/api/room-types/${type.id}`).set(as(admin)).send({ capacity: 1 }).expect(202);
    const guest = await db().guest.create({ data: { firstName: 'Synthetic', lastName: 'Guest', email: 'test@example.invalid' } });
    const start = new Date(Date.now() + 7 * 86_400_000);
    await db().reservation.create({ data: {
      reservationNumber: randomUUID(), guestId: guest.id, roomTypeId: type.id,
      guestCount: 2, checkInDate: start, checkOutDate: new Date(start.getTime() + 86_400_000),
      nightlyRateCentavos: 100_000, totalAmountCentavos: 100_000, status: 'CONFIRMED',
    } });
    await client().post(`/api/change-requests/${pending.body.data.id}/approve`).set(as(superAdmin)).expect(409);
    expect((await db().roomType.findUniqueOrThrow({ where: { id: type.id } })).capacity).toBe(2);
    expect((await db().changeRequest.findUniqueOrThrow({ where: { id: pending.body.data.id } })).status).toBe('PENDING');
  });

  it('publishes approved uploads and delays image edits/deletion until approval', async () => {
    const type = await fixture();
    const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'white' } }).png().toBuffer();
    const pending = await client().post(`/api/room-types/${type.id}/images`).set(as(admin))
      .attach('file', png, 'room.png').expect(202);
    await client().post(`/api/change-requests/${pending.body.data.id}/approve`).set(as(superAdmin)).expect(200);
    const image = await db().roomImage.findFirstOrThrow({ where: { roomTypeId: type.id } });
    await client().get(`/api/room-images/${image.id}/file`).expect(200);
    const edit = await client().patch(`/api/room-types/${type.id}/images/${image.id}`).set(as(admin))
      .send({ altText: 'Approved alt text' }).expect(202);
    expect((await db().roomImage.findUniqueOrThrow({ where: { id: image.id } })).altText).toBeNull();
    await client().post(`/api/change-requests/${edit.body.data.id}/approve`).set(as(superAdmin)).expect(200);
    const removal = await client().delete(`/api/room-types/${type.id}/images/${image.id}`).set(as(admin)).expect(202);
    expect(files.has(image.filePath)).toBe(true);
    await client().post(`/api/change-requests/${removal.body.data.id}/approve`).set(as(superAdmin)).expect(200);
    expect(await db().roomImage.findUnique({ where: { id: image.id } })).toBeNull();
    expect(files.has(image.filePath)).toBe(false);
    await client().get(`/api/room-images/${image.id}/file`).expect(404);
  });
});
