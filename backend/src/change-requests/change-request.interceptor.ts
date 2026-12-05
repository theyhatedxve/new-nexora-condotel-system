import {
  applyDecorators, CallHandler, ExecutionContext, ForbiddenException, Injectable,
  NestInterceptor, SetMetadata, UseInterceptors,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { from, type Observable } from 'rxjs';
import type { AuthenticatedUser } from '../common/ownership/ownership.service.js';
import { getAllowedOrigins } from '../auth/auth.config.js';
import { CHANGE_OPERATION, configurationInput, type ConfigurationOperation } from './change-request-input.js';
import { ChangeRequestsService } from './change-requests.service.js';

@Injectable()
export class ChangeRequestInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector, private readonly requests: ChangeRequestsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    if (request.user?.role !== 'ADMIN') return next.handle();
    const operation = this.reflector.get<ConfigurationOperation>(CHANGE_OPERATION, context.getHandler());
    return from(this.submit(request, context.switchToHttp().getResponse<Response>(), operation));
  }

  private async submit(request: Request & { user?: AuthenticatedUser }, response: Response, operation: ConfigurationOperation) {
    // Preserve pricing's existing Origin check when bypassing its immediate-save handler.
    if (operation === 'pricing.update' && !getAllowedOrigins().includes(request.get('origin') ?? '')) {
      throw new ForbiddenException('Request origin is not allowed.');
    }
    const input = await configurationInput(operation, request.body);
    const id = request.params.id as string;
    const parentId = operation === 'room.create' ? input.roomTypeId as string
      : operation.startsWith('image.') || operation === 'amenity.attach' || operation === 'amenity.detach' ? id : null;
    const targetId = operation.endsWith('.create') || operation === 'image.upload' ? null
      : operation === 'amenity.attach' ? input.amenityId as string
      : operation.startsWith('image.') ? request.params.imageId as string
      : operation === 'amenity.detach' ? request.params.amenityId as string : id;
    const data = await this.requests.submit(request.user, operation, targetId, parentId, input, request.file);
    response.status(202);
    response.setHeader('Cache-Control', 'no-store');
    return { data };
  }
}

export function ConfigurationChange(operation: ConfigurationOperation) {
  return applyDecorators(SetMetadata(CHANGE_OPERATION, operation), UseInterceptors(ChangeRequestInterceptor));
}
