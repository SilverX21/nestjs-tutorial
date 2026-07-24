import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { Response } from 'express';

//we can use this interceptor to transform the response data before sending it to the client. It wraps the original response in a standardized format that includes the status code, a message, and the actual data. This can be useful for maintaining consistency in API responses across different endpoints.
@Injectable()
export class TransformInterceptor<T> implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const response = context.switchToHttp().getResponse<Response>();
    const statusCode = response.statusCode ?? 200;

    return next.handle().pipe(
      map((data: T) => ({
        statusCode,
        message: 'Request successful',
        data,
      })),
    );
  }
}
