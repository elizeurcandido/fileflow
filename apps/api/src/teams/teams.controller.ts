import {
    Controller,
    Get,
    Post,
    Patch,
    Delete,
    Body,
    Param,
    UseGuards,
    Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TeamsService } from './teams.service';
import { TeamAccessGuard } from './guards/team-access.guard';
import { RequireTeamRole } from './decorators/require-team-role.decorator';

@ApiTags('Teams')
@Controller('teams')
@UseGuards(JwtAuthGuard, TeamAccessGuard)
@ApiBearerAuth()
export class TeamsController {
    constructor(private teamsService: TeamsService) { }

    @Post()
    @ApiOperation({ summary: 'Criar equipe' })
    async createTeam(
        @Request() req,
        @Body() body: { name: string; slug: string; description?: string },
    ) {
        const team = await this.teamsService.createTeam(req.user.userId, body);
        return { success: true, team };
    }

    @Get()
    @ApiOperation({ summary: 'Listar equipes do usuário' })
    async getUserTeams(@Request() req) {
        const teams = await this.teamsService.getUserTeams(req.user.userId);
        return { success: true, teams };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Obter detalhes da equipe' })
    async getTeam(@Request() req, @Param('id') id: string) {
        const team = await this.teamsService.getTeam(id, req.user.userId);
        return { success: true, team };
    }

    @Patch(':id')
    @RequireTeamRole('OWNER', 'ADMIN')
    @ApiOperation({ summary: 'Atualizar equipe' })
    async updateTeam(
        @Request() req,
        @Param('id') id: string,
        @Body() body: { name?: string; description?: string; logo?: string },
    ) {
        const team = await this.teamsService.updateTeam(id, req.user.userId, body);
        return { success: true, team };
    }

    @Post(':id/members')
    @RequireTeamRole('OWNER', 'ADMIN')
    @ApiOperation({ summary: 'Convidar membro' })
    async inviteMember(
        @Request() req,
        @Param('id') teamId: string,
        @Body() body: { userId: string; role?: 'ADMIN' | 'MEMBER' | 'VIEWER' },
    ) {
        const member = await this.teamsService.inviteMember(teamId, req.user.userId, body.userId, body.role);
        return { success: true, member };
    }

    @Patch(':id/members/:userId')
    @RequireTeamRole('OWNER', 'ADMIN')
    @ApiOperation({ summary: 'Atualizar role do membro' })
    async updateMemberRole(
        @Request() req,
        @Param('id') teamId: string,
        @Param('userId') userId: string,
        @Body() body: { role: 'ADMIN' | 'MEMBER' | 'VIEWER' },
    ) {
        const member = await this.teamsService.updateMemberRole(teamId, req.user.userId, userId, body.role);
        return { success: true, member };
    }

    @Delete(':id/members/:userId')
    @RequireTeamRole('OWNER', 'ADMIN')
    @ApiOperation({ summary: 'Remover membro' })
    async removeMember(
        @Request() req,
        @Param('id') teamId: string,
        @Param('userId') userId: string,
    ) {
        await this.teamsService.removeMember(teamId, req.user.userId, userId);
        return { success: true, message: 'Membro removido' };
    }
}
