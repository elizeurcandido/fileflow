import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { nanoid } from 'nanoid';
import { PrismaService } from '../prisma/prisma.service';

import { RegisterDto, LoginDto, AuthResponse } from '@fileflow/types';

@Injectable()
export class AuthService {
    constructor(
        private prisma: PrismaService,
        private jwtService: JwtService,
    ) { }

    async register(dto: RegisterDto): Promise<AuthResponse> {
        const existingUser = await this.prisma.user.findUnique({ where: { email: dto.email } });

        if (existingUser) {
            throw new ConflictException('Email already registered');
        }

        const passwordHash = await bcrypt.hash(dto.password, 10);
        const teamSlug = `${dto.teamName.toLowerCase().replace(/\s+/g, '-')}-${nanoid(6)}`;

        const { user, team } = await this.prisma.$transaction(async (tx) => {
            const createdUser = await tx.user.create({
                data: {
                    email: dto.email,
                    name: dto.name,
                    password: passwordHash,
                    role: 'ADMIN',
                },
            });

            const createdTeam = await tx.team.create({
                data: {
                    name: dto.teamName,
                    slug: teamSlug,
                    ownerId: createdUser.id,
                },
            });

            await tx.teamMember.create({
                data: {
                    teamId: createdTeam.id,
                    userId: createdUser.id,
                    role: 'OWNER',
                },
            });

            return { user: createdUser, team: createdTeam };
        });

        const tokens = await this.generateTokens(user, team.id);

        return {
            ...tokens,
            user: this.sanitizeUser(user, team.id) as any,
            team: team as any,
            tenant: team,
        };
    }

    async login(dto: LoginDto): Promise<AuthResponse> {
        const user = await this.prisma.user.findUnique({
            where: { email: dto.email },
            include: {
                teamMembers: {
                    take: 1,
                    include: {
                        team: true,
                    },
                },
                ownedTeams: {
                    take: 1,
                },
            },
        });

        if (!user?.password) {
            throw new UnauthorizedException('Invalid credentials');
        }

        const isPasswordValid = await bcrypt.compare(dto.password, user.password);
        if (!isPasswordValid) {
            throw new UnauthorizedException('Invalid credentials');
        }

        const team = user.ownedTeams[0] ?? user.teamMembers[0]?.team ?? null;
        const tokens = await this.generateTokens(user, team?.id);

        return {
            ...tokens,
            user: this.sanitizeUser(user, team?.id) as any,
            team: team as any,
            tenant: team,
        };
    }

    async validateUser(userId: string): Promise<any> {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            include: {
                teamMembers: {
                    take: 1,
                    include: {
                        team: true,
                    },
                },
                ownedTeams: {
                    take: 1,
                },
            },
        });

        if (!user) {
            throw new UnauthorizedException('User not found');
        }

        const team = user.ownedTeams[0] ?? user.teamMembers[0]?.team ?? null;
        return this.sanitizeUser(user, team?.id);
    }

    async generateTokens(user: any, teamId?: string) {
        const payload = {
            sub: user.id,
            email: user.email,
            teamId,
            role: user.role,
        };

        return {
            accessToken: this.jwtService.sign(payload),
            refreshToken: this.jwtService.sign(payload, { expiresIn: '7d' }),
        };
    }

    private sanitizeUser(user: any, teamId?: string) {
        const { password, teamMembers, ownedTeams, ...sanitized } = user;
        return {
            ...sanitized,
            teamId,
            tenantId: teamId,
        };
    }
}
