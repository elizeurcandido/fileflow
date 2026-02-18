import { BadRequestException, Body, Controller, Get, Put, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { UsersService } from './users.service';

@ApiTags('Users')
@Controller('users')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
export class UsersController {
    constructor(private usersService: UsersService) { }

    @Get('me')
    async getProfile(@Request() req) {
        const user = await this.usersService.findById(req.user.userId);
        if (!user) {
            throw new BadRequestException('Usuário não encontrado');
        }

        return {
            success: true,
            data: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                teamId: req.user.teamId,
                createdAt: user.createdAt,
                updatedAt: user.updatedAt,
            },
        };
    }

    @Put('profile')
    async updateProfile(
        @Request() req,
        @Body() body: { name?: string; email?: string },
    ) {
        if (!body.name && !body.email) {
            throw new BadRequestException('Nenhum campo para atualizar');
        }

        const updated = await this.usersService.updateProfile(req.user.userId, {
            name: body.name,
            email: body.email,
        });

        return {
            success: true,
            data: {
                id: updated.id,
                name: updated.name,
                email: updated.email,
                role: updated.role,
                teamId: req.user.teamId,
                createdAt: updated.createdAt,
                updatedAt: updated.updatedAt,
            },
        };
    }
}
