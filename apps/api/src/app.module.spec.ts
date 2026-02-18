import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('AppModule rate limit guard', () => {
    it('keeps global APP_GUARD with ThrottlerGuard in app module', () => {
        const appModulePath = resolve(__dirname, 'app.module.ts');
        const appModuleSource = readFileSync(appModulePath, 'utf8');

        expect(appModuleSource).toContain('APP_GUARD');
        expect(appModuleSource).toContain('ThrottlerGuard');
        expect(appModuleSource).toContain('provide: APP_GUARD');
        expect(appModuleSource).toContain('useClass: ThrottlerGuard');
    });
});
