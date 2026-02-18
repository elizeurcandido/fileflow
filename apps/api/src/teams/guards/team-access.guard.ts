import {
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TeamMemberRole } from '@fileflow/database';
import { PrismaService } from '../../prisma/prisma.service';
import { TEAM_ROLE_REQUIREMENTS_KEY } from '../decorators/require-team-role.decorator';

@Injectable()
export class TeamAccessGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
        private readonly prisma: PrismaService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest();
        const userId = request.user?.userId ?? request.user?.id;

        if (!userId) {
            throw new UnauthorizedException('UsuÃ¡rio nÃ£o autenticado');
        }

        const teamId = this.extractTeamId(request);
        if (!teamId) {
            return true;
        }

        const membership = await this.prisma.teamMember.findUnique({
            where: { teamId_userId: { teamId, userId } },
        });

        if (!membership) {
            throw new ForbiddenException('Acesso negado ao time informado');
        }

        const requiredRoles =
            this.reflector.getAllAndOverride<TeamMemberRole[]>(
                TEAM_ROLE_REQUIREMENTS_KEY,
                [context.getHandler(), context.getClass()],
            ) || [];

        if (requiredRoles.length > 0 && !requiredRoles.includes(membership.role)) {
            throw new ForbiddenException('PermissÃ£o insuficiente para esta aÃ§Ã£o');
        }

        request.teamId = teamId;
        request.teamMembership = membership;

        return true;
    }

    private extractTeamId(request: any): string | undefined {
        return request?.params?.teamId
            || request?.params?.id
            || request?.body?.teamId
            || request?.query?.teamId;
    }
}

