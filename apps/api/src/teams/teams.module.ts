import { Module } from '@nestjs/common';
import { TeamsService } from './teams.service';
import { TeamsController } from './teams.controller';
import { TeamAccessGuard } from './guards/team-access.guard';

@Module({
    controllers: [TeamsController],
    providers: [TeamsService, TeamAccessGuard],
    exports: [TeamsService],
})
export class TeamsModule { }
