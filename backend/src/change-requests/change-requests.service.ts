import {
  ConflictException, ForbiddenException, Injectable, Logger, NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ChangeRequest, Prisma } from '../generated/prisma/client.js';
import type { AuthenticatedUser } from '../common/ownership/ownership.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { withInventoryWrite } from '../reservations/inventory/inventory-write.js';
import { ImageStorageService } from '../room-images/image-storage.service.js';
import { ImageValidationService } from '../room-images/image-validation.service.js';
import type { ConfigurationOperation } from './change-request-input.js';
import { configurationSnapshot, publicConfiguration } from './change-request-snapshot.js';

const names = { requester: { select: { name: true } }, reviewer: { select: { name: true } } } as const;
type RequestWithNames = Prisma.ChangeRequestGetPayload<{ include: typeof names }>;

@Injectable()
export class ChangeRequestsService {
  private readonly logger = new Logger(ChangeRequestsService.name);
  constructor(
    readonly prisma: PrismaService,
    private readonly storage: ImageStorageService,
    private readonly validation: ImageValidationService,
  ) {}

  async authorize(tx: Prisma.TransactionClient, identity: Pick<AuthenticatedUser, 'id' | 'role'> | undefined, roles: string[]) {
    if (!identity?.id) throw new UnauthorizedException('Authentication required.');
    const user = await tx.user.findUnique({ where: { id: identity.id }, include: { role: true } });
    if (!user || user.status !== 'ACTIVE' || user.mustChangePassword) {
      throw new UnauthorizedException('An active account is required.');
    }
    if (user.role.name !== identity.role || !roles.includes(user.role.name)) {
      throw new ForbiddenException('Configuration approval permission is required.');
    }
    return user;
  }

  view(record: RequestWithNames) {
    return {
      id: record.id, operation: record.operation, targetId: record.targetId,
      parentId: record.parentId, status: record.status,
      requestedByUserId: record.requestedByUserId, requesterName: record.requester.name,
      reviewerName: record.reviewer?.name ?? null,
      createdAt: record.createdAt, reviewedAt: record.reviewedAt,
    };
  }

  async submit(
    identity: AuthenticatedUser | undefined, operation: ConfigurationOperation,
    targetId: string | null, parentId: string | null,
    input: Record<string, unknown>, file?: Express.Multer.File,
  ) {
    let filePath: string | undefined;
    // Validate/decode outside the DB transaction. A pending file has no public image record.
    if (operation === 'image.upload') {
      await this.authorize(this.prisma, identity, ['ADMIN']);
      filePath = await this.storage.save(await this.validation.normalize(file));
    }
    try {
      return await withInventoryWrite(this.prisma, async (tx) => {
        await this.authorize(tx, identity, ['ADMIN']);
        const pending = await tx.changeRequest.count({
          where: { requestedByUserId: identity!.id, status: 'PENDING' },
        });
        if (pending >= 50) throw new ConflictException('Review existing pending requests before submitting more.');
        const before = await configurationSnapshot(tx, operation, targetId, parentId);
        const requestedJson = JSON.stringify({ ...input, ...(filePath ? { filePath } : {}) });
        const duplicate = await tx.changeRequest.findFirst({ where: {
          requestedByUserId: identity!.id, status: 'PENDING', operation,
          targetId, parentId, requestedJson,
        } });
        if (duplicate) throw new ConflictException('This change is already pending approval.');
        const request = await tx.changeRequest.create({ data: {
          operation, targetId, parentId, requestedJson,
          beforeJson: JSON.stringify(before), requestedByUserId: identity!.id,
        }, include: names });
        await tx.auditLog.create({ data: {
          actorUserId: identity!.id, action: 'configuration.requested',
          entityType: 'ChangeRequest', entityId: request.id,
          detailsJson: JSON.stringify({ operation, targetId, parentId }),
        } });
        return this.view(request);
      });
    } catch (error) {
      if (filePath) await this.cleanupFile(filePath);
      throw error;
    }
  }

  async find(tx: Prisma.TransactionClient, id: string, identity: AuthenticatedUser | undefined) {
    await this.authorize(tx, identity, ['ADMIN', 'SUPER_ADMIN']);
    const record = await tx.changeRequest.findFirst({
      where: { id, ...(identity!.role === 'ADMIN' ? { requestedByUserId: identity!.id } : {}) },
      include: names,
    });
    if (!record) throw new NotFoundException('Change request not found.');
    return record;
  }

  async list(identity: AuthenticatedUser | undefined, page: number, limit: number) {
    return this.prisma.$transaction(async (tx) => {
      await this.authorize(tx, identity, ['ADMIN', 'SUPER_ADMIN']);
      const where = identity!.role === 'ADMIN' ? { requestedByUserId: identity!.id } : {};
      const total = await tx.changeRequest.count({ where });
      const totalPages = Math.max(1, Math.ceil(total / limit));
      page = Math.min(page, totalPages);
      const items = await tx.changeRequest.findMany({ where, include: names,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * limit, take: limit });
      return { items: items.map((record) => this.view(record)), total, page, limit, totalPages };
    });
  }

  async detail(id: string, identity: AuthenticatedUser | undefined) {
    return this.prisma.$transaction(async (tx) => {
      const record = await this.find(tx, id, identity);
      let current: unknown = null;
      try {
        current = await configurationSnapshot(tx, record.operation as ConfigurationOperation, record.targetId, record.parentId);
      } catch (error) {
        if (!(error instanceof NotFoundException)) throw error;
      }
      return { ...this.view(record),
        before: publicConfiguration(JSON.parse(record.beforeJson)),
        requested: publicConfiguration(JSON.parse(record.requestedJson)),
        current: publicConfiguration(JSON.parse(JSON.stringify(current))),
      };
    });
  }

  async readImage(id: string, identity: AuthenticatedUser | undefined) {
    const record = await this.find(this.prisma, id, identity);
    if (record.operation !== 'image.upload' || record.status === 'REJECTED') {
      throw new NotFoundException('Request image not found.');
    }
    try {
      return await this.storage.read((JSON.parse(record.requestedJson) as { filePath: string }).filePath);
    } catch {
      throw new NotFoundException('Request image is no longer available.');
    }
  }

  async finish(tx: Prisma.TransactionClient, record: ChangeRequest, reviewerId: string, status: 'APPROVED' | 'REJECTED') {
    const result = await tx.changeRequest.updateMany({
      where: { id: record.id, status: 'PENDING' },
      data: { status, reviewedByUserId: reviewerId, reviewedAt: new Date() },
    });
    if (result.count !== 1) throw new ConflictException('This request has already been reviewed.');
    await tx.auditLog.create({ data: {
      actorUserId: reviewerId, action: `configuration.${status.toLowerCase()}`,
      entityType: 'ChangeRequest', entityId: record.id,
      detailsJson: JSON.stringify({ operation: record.operation, requestedByUserId: record.requestedByUserId }),
    } });
    return this.view(await tx.changeRequest.findUniqueOrThrow({ where: { id: record.id }, include: names }));
  }

  async cleanupFile(filePath: string) {
    try { await this.storage.remove(filePath); }
    catch { this.logger.error(`Configuration image cleanup required for storage key ${filePath}`); }
  }
}
