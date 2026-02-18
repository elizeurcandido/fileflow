import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const Team = createParamDecorator(
    (data: unknown, ctx: ExecutionContext) => {
        const request = ctx.switchToHttp().getRequest();
        return request.team;
    },
);

export const TeamId = createParamDecorator(
    (data: unknown, ctx: ExecutionContext) => {
        const request = ctx.switchToHttp().getRequest();
        return request.team?.id || request.user?.teamId;
    },
);
