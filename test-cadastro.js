const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function testCadastro() {
    try {
        console.log('🔍 Testando conexão com banco de dados...');
        
        // Testar conexão
        await prisma.$connect();
        console.log('✅ Conectado ao PostgreSQL com sucesso!');
        
        // Criar usuário de teste
        const hashedPassword = await bcrypt.hash('12345678', 10);
        
        console.log('📝 Criando usuário de teste...');
        
        // Criar usuário e team juntos
        const user = await prisma.user.create({
            data: {
                email: 'test@example.com',
                name: 'Test User',
                password: hashedPassword,
            }
        });
        
        console.log('✅ Usuário criado:', user.id);
        console.log('📧 Email:', user.email);
        console.log('👤 Nome:', user.name);
        
        // Criar team
        const team = await prisma.team.create({
            data: {
                name: 'Test Team',
                slug: 'test-team-' + Date.now(),
                ownerId: user.id,
            }
        });
        
        console.log('✅ Team criado:', team.id);
        
        // Adicionar usuário como membro do team
        await prisma.teamMember.create({
            data: {
                userId: user.id,
                teamId: team.id,
                role: 'OWNER',
            }
        });
        
        console.log('✅ Usuário adicionado ao team como OWNER');
        
        // Criar credit wallet
        await prisma.creditWallet.create({
            data: {
                userId: user.id,
                teamId: team.id,
                balance: 100, // 100 créditos de bônus
            }
        });
        
        console.log('✅ Carteira de créditos criada com 100 créditos');
        
        console.log('\n🎉 CADASTRO TESTE CRIADO COM SUCESSO!');
        console.log('📱 Você pode agora fazer login com:');
        console.log('   Email: test@example.com');
        console.log('   Senha: 12345678');
        
    } catch (error) {
        console.error('❌ Erro:', error.message);
        console.error('Stack:', error.stack);
    } finally {
        await prisma.$disconnect();
    }
}

testCadastro();