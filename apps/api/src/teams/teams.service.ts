import {
    Injectable,
    NotFoundException,
    BadRequestException,
    ForbiddenException,
} from '@nestjs/common';
import { TeamMemberRole } from '@fileflow/database';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TeamsService {
    constructor(private readonly prisma: PrismaService) {}

    /**
     * Criar equipe
     */
    async createTeam(ownerId: string, data: { name: string; slug: string; description?: string }) {
        const existing = await this.prisma.team.findUnique({
            where: { slug: data.slug },
        });

        if (existing) {
            throw new BadRequestException('Slug já está em uso');
        }

        const team = await this.prisma.team.create({
            data: {
                name: data.name,
                slug: data.slug,
                description: data.description,
                ownerId,
                members: {
                    create: {
                        userId: ownerId,
                        role: 'OWNER',
                    },
                },
            },
            include: {
                members: { include: { user: { select: { id: true, name: true, email: true } } } },
            },
        });

        return team;
    }

    /**
     * Obter equipe por ID
     */
    async getTeam(teamId: string, userId: string) {
        const team = await this.prisma.team.findFirst({
            where: {
                id: teamId,
                members: { some: { userId } },
            },
            include: {
                owner: { select: { id: true, name: true, email: true } },
                members: {
                    include: {
                        user: { select: { id: true, name: true, email: true, avatar: true } },
                    },
                },
                subscription: { include: { plan: true } },
            },
        });

        if (!team) {
            throw new NotFoundException('Equipe não encontrada');
        }

        return team;
    }

    /**
     * Listar equipes do usuário
     */
    async getUserTeams(userId: string) {
        return this.prisma.team.findMany({
            where: {
                members: { some: { userId } },
            },
            include: {
                owner: { select: { id: true, name: true, email: true } },
                members: {
                    include: {
                        user: { select: { id: true, name: true, email: true } },
                    },
                },
                subscription: { include: { plan: true } },
            },
        });
    }

    /**
     * Atualizar equipe
     */
    async updateTeam(
        teamId: string,
        actorUserId: string,
        data: { name?: string; description?: string; logo?: string },
    ) {
        await this.assertTeamAccess(teamId, actorUserId, ['OWNER', 'ADMIN']);

        return this.prisma.team.update({
            where: { id: teamId },
            data,
        });
    }

    /**
     * Convidar membro
     */
    async inviteMember(
        teamId: string,
        actorUserId: string,
        userId: string,
        role: 'ADMIN' | 'MEMBER' | 'VIEWER' = 'MEMBER',
    ) {
        await this.assertTeamAccess(teamId, actorUserId, ['OWNER', 'ADMIN']);

        const existing = await this.prisma.teamMember.findUnique({
            where: { teamId_userId: { teamId, userId } },
        });

        if (existing) {
            throw new BadRequestException('Usuário já é membro da equipe');
        }

        return this.prisma.teamMember.create({
            data: {
                teamId,
                userId,
                role,
            },
            include: {
                user: { select: { id: true, name: true, email: true } },
            },
        });
    }

    /**
     * Atualizar role do membro
     */
    async updateMemberRole(
        teamId: string,
        actorUserId: string,
        userId: string,
        role: 'ADMIN' | 'MEMBER' | 'VIEWER',
    ) {
        await this.assertTeamAccess(teamId, actorUserId, ['OWNER', 'ADMIN']);

        const member = await this.prisma.teamMember.findUnique({
            where: { teamId_userId: { teamId, userId } },
        });

        if (!member) {
            throw new NotFoundException('Membro não encontrado');
        }

        if (member.role === 'OWNER') {
            throw new BadRequestException('Não é possível alterar o role do owner');
        }

        return this.prisma.teamMember.update({
            where: { teamId_userId: { teamId, userId } },
            data: { role },
        });
    }

    /**
     * Remover membro
     */
    async removeMember(teamId: string, actorUserId: string, userId: string) {
        await this.assertTeamAccess(teamId, actorUserId, ['OWNER', 'ADMIN']);

        const member = await this.prisma.teamMember.findUnique({
            where: { teamId_userId: { teamId, userId } },
        });

        if (!member) {
            throw new NotFoundException('Membro não encontrado');
        }

        if (member.role === 'OWNER') {
            throw new BadRequestException('Não é possível remover o owner da equipe');
        }

        return this.prisma.teamMember.delete({
            where: { teamId_userId: { teamId, userId } },
        });
    }

    private async assertTeamAccess(
        teamId: string,
        userId: string,
        requiredRoles?: TeamMemberRole[],
    ) {
        const membership = await this.prisma.teamMember.findUnique({
            where: { teamId_userId: { teamId, userId } },
        });

        if (!membership) {
            throw new ForbiddenException('Acesso negado ao time informado');
        }

        if (requiredRoles && requiredRoles.length > 0 && !requiredRoles.includes(membership.role)) {
            throw new ForbiddenException('Permissão insuficiente para esta ação');
        }
    }
}

