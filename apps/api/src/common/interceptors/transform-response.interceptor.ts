import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    message?: string;
    meta?: {
        timestamp: string;
        path: string;
    };
}

@Injectable()
export class TransformResponseInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
    intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
        const request = context.switchToHttp().getRequest();

        return next.handle().pipe(
            map((responseData) => {
                const sanitizedResponse = responseData as T;

                if (
                    sanitizedResponse &&
                    typeof sanitizedResponse === 'object' &&
                    'success' in sanitizedResponse
                ) {
                    return sanitizedResponse as ApiResponse<T>;
                }

                if (
                    sanitizedResponse &&
                    typeof sanitizedResponse === 'object' &&
                    ('data' in sanitizedResponse || 'message' in sanitizedResponse)
                ) {
                    return {
                        success: true,
                        ...sanitizedResponse,
                        meta: {
                            timestamp: new Date().toISOString(),
                            path: request.url,
                        },
                    };
                }

                return {
                    success: true,
                    data: sanitizedResponse,
                    meta: {
                        timestamp: new Date().toISOString(),
                        path: request.url,
                    },
                };
            }),
        );
    }
}
