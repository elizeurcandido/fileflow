import { SetMetadata } from '@nestjs/common';
import { TeamMemberRole } from '@fileflow/database';

export const TEAM_ROLE_REQUIREMENTS_KEY = 'teamRoleRequirements';

export const RequireTeamRole = (...roles: TeamMemberRole[]) =>
    SetMetadata(TEAM_ROLE_REQUIREMENTS_KEY, roles);
