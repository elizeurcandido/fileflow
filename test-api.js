require('dotenv').config();
const express = require('express');
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');
const jwt = require('jsonwebtoken');

const app = express();
app.use(express.json());

const prisma = new PrismaClient();

// Validação de ambiente
if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
    console.error('❌ JWT secrets not found');
    process.exit(1);
}

// CORS
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', 'http://localhost:3000');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
        res.sendStatus(200);
    } else {
        next();
    }
});

// Registro
app.post('/api/auth/register', async (req, res) => {
    try {
        const { email, password, name, teamName } = req.body;
        
        console.log('🔍 Tentando registrar:', { email, name, teamName });
        
        // Verificar usuário existente
        const existingUser = await prisma.user.findUnique({ where: { email } });
        if (existingUser) {
            return res.status(409).json({ 
                success: false,
                statusCode: 409,
                message: 'Email already registered' 
            });
        }
        
        // Hash da senha
        const passwordHash = await bcrypt.hash(password, 10);
        const teamSlug = `${teamName.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
        
        console.log('📝 Criando usuário e team...');
        
        // Criar usuário e team em transação
        const result = await prisma.$transaction(async (tx) => {
            const createdUser = await tx.user.create({
                data: {
                    email,
                    name,
                    password: passwordHash,
                    role: 'ADMIN',
                },
            });
            
            const createdTeam = await tx.team.create({
                data: {
                    name: teamName,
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
            
            await tx.creditWallet.create({
                data: {
                    userId: createdUser.id,
                    teamId: createdTeam.id,
                    balance: 100,
                },
            });
            
            return { user: createdUser, team: createdTeam };
        });
        
        console.log('✅ Usuário criado:', result.user.id);
        
        // Gerar tokens
        const accessToken = jwt.sign(
            { 
                sub: result.user.id,
                email: result.user.email,
                role: result.user.role,
                teamId: result.team.id 
            },
            process.env.JWT_SECRET,
            { expiresIn: '15m' }
        );
        
        const refreshToken = jwt.sign(
            { 
                sub: result.user.id,
                type: 'refresh' 
            },
            process.env.JWT_REFRESH_SECRET,
            { expiresIn: '7d' }
        );
        
        // Retornar response
        res.json({
            success: true,
            data: {
                accessToken,
                refreshToken,
                user: {
                    id: result.user.id,
                    email: result.user.email,
                    name: result.user.name,
                    role: result.user.role,
                    isActive: result.user.isActive,
                    createdAt: result.user.createdAt,
                    updatedAt: result.user.updatedAt,
                },
                team: {
                    id: result.team.id,
                    name: result.team.name,
                    slug: result.team.slug,
                    ownerId: result.team.ownerId,
                    isActive: result.team.isActive,
                    createdAt: result.team.createdAt,
                    updatedAt: result.team.updatedAt,
                }
            }
        });
        
    } catch (error) {
        console.error('❌ Erro no registro:', error);
        res.status(500).json({ 
            success: false,
            statusCode: 500,
            message: 'Internal server error',
            error: error.message 
        });
    }
});

// Login
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        console.log('🔍 Tentando login:', { email });
        
        // Buscar usuário com team
        const user = await prisma.user.findFirst({
            where: { 
                email,
                isActive: true
            },
            include: {
                teamMembers: {
                    include: {
                        team: true
                    }
                }
            }
        });
        
        if (!user) {
            return res.status(401).json({ 
                success: false,
                statusCode: 401,
                message: 'Invalid credentials' 
            });
        }
        
        // Verificar senha
        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
            return res.status(401).json({ 
                success: false,
                statusCode: 401,
                message: 'Invalid credentials' 
            });
        }
        
        // Pegar o primeiro team do usuário
        const teamMember = user.teamMembers[0];
        if (!teamMember) {
            return res.status(401).json({ 
                success: false,
                statusCode: 401,
                message: 'User has no team' 
            });
        }
        
        const team = teamMember.team;
        
        console.log('✅ Login successful:', user.id);
        
        // Gerar tokens
        const accessToken = jwt.sign(
            { 
                sub: user.id,
                email: user.email,
                role: user.role,
                teamId: team.id 
            },
            process.env.JWT_SECRET,
            { expiresIn: '15m' }
        );
        
        const refreshToken = jwt.sign(
            { 
                sub: user.id,
                type: 'refresh' 
            },
            process.env.JWT_REFRESH_SECRET,
            { expiresIn: '7d' }
        );
        
        // Retornar response
        res.json({
            success: true,
            data: {
                accessToken,
                refreshToken,
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    role: user.role,
                    isActive: user.isActive,
                    createdAt: user.createdAt,
                    updatedAt: user.updatedAt,
                },
                team: {
                    id: team.id,
                    name: team.name,
                    slug: team.slug,
                    ownerId: team.ownerId,
                    isActive: team.isActive,
                    createdAt: team.createdAt,
                    updatedAt: team.updatedAt,
                }
            }
        });
        
    } catch (error) {
        console.error('❌ Erro no login:', error);
        res.status(500).json({ 
            success: false,
            statusCode: 500,
            message: 'Internal server error',
            error: error.message 
        });
    }
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({ success: true, message: 'API is running' });
});

const PORT = process.env.PORT || 3001;

async function start() {
    try {
        await prisma.$connect();
        console.log('✅ Conectado ao banco de dados');
        
        app.listen(PORT, () => {
            console.log(`🚀 Test API running on http://localhost:${PORT}`);
            console.log(`📚 Health check: http://localhost:${PORT}/api/health`);
        });
    } catch (error) {
        console.error('❌ Failed to start:', error);
        process.exit(1);
    }
}

start();