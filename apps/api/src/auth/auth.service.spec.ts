import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

describe('AuthService', () => {
    const jwtService = { sign: jest.fn() } as unknown as JwtService;

    const prisma = {
        user: {
            findUnique: jest.fn(),
            create: jest.fn(),
        },
        team: {
            create: jest.fn(),
        },
        teamMember: {
            create: jest.fn(),
        },
        $transaction: jest.fn(),
    } as any;

    let service: AuthService;

    beforeEach(() => {
        jest.clearAllMocks();
        service = new AuthService(prisma, jwtService);
    });

    it('register cria usuario/time e retorna tokens', async () => {
        prisma.user.findUnique.mockResolvedValue(null);

        const createdUser = {
            id: 'u1',
            email: 'new@fileflow.dev',
            name: 'New User',
            password: 'hashed-pass',
            role: 'ADMIN',
        };

        const createdTeam = {
            id: 't1',
            name: 'Team One',
            slug: 'team-one-abc123',
        };

        prisma.$transaction.mockImplementation(async (callback: any) => callback({
            user: { create: jest.fn().mockResolvedValue(createdUser) },
            team: { create: jest.fn().mockResolvedValue(createdTeam) },
            teamMember: { create: jest.fn().mockResolvedValue({ id: 'tm1' }) },
        }));

        jest.spyOn(bcrypt, 'hash').mockResolvedValue('hashed-pass' as never);
        (jwtService.sign as jest.Mock)
            .mockReturnValueOnce('access-token')
            .mockReturnValueOnce('refresh-token');

        const result = await service.register({
            email: 'new@fileflow.dev',
            name: 'New User',
            password: 'plain-pass',
            teamName: 'Team One',
        });

        expect(result.accessToken).toBe('access-token');
        expect(result.refreshToken).toBe('refresh-token');
        expect(result.user.email).toBe('new@fileflow.dev');
        expect(result.team.id).toBe('t1');
        expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: 'new@fileflow.dev' } });
    });

    it('register falha quando email ja existe', async () => {
        prisma.user.findUnique.mockResolvedValue({ id: 'existing-user' });

        await expect(service.register({
            email: 'exists@fileflow.dev',
            name: 'Existing',
            password: '123456',
            teamName: 'Existing Team',
        })).rejects.toBeInstanceOf(ConflictException);
    });

    it('login retorna tokens para credenciais validas', async () => {
        prisma.user.findUnique.mockResolvedValue({
            id: 'u-login',
            email: 'login@fileflow.dev',
            name: 'Login User',
            password: 'hashed-pass',
            role: 'ADMIN',
            teamMembers: [],
            ownedTeams: [{ id: 't-login', name: 'Team Login' }],
        });

        jest.spyOn(bcrypt, 'compare').mockResolvedValue(true as never);
        (jwtService.sign as jest.Mock)
            .mockReturnValueOnce('access-token')
            .mockReturnValueOnce('refresh-token');

        const result = await service.login({
            email: 'login@fileflow.dev',
            password: 'plain-pass',
        });

        expect(result.accessToken).toBe('access-token');
        expect(result.refreshToken).toBe('refresh-token');
        expect(result.user.id).toBe('u-login');
        expect(result.team.id).toBe('t-login');
    });

    it('login falha quando senha invalida', async () => {
        prisma.user.findUnique.mockResolvedValue({
            id: 'u-login',
            email: 'login@fileflow.dev',
            name: 'Login User',
            password: 'hashed-pass',
            role: 'ADMIN',
            teamMembers: [],
            ownedTeams: [],
        });

        jest.spyOn(bcrypt, 'compare').mockResolvedValue(false as never);

        await expect(service.login({
            email: 'login@fileflow.dev',
            password: 'wrong-pass',
        })).rejects.toBeInstanceOf(UnauthorizedException);
    });
});
