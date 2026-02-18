import { apiClient } from './client';

export type TeamMemberRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';

export interface TeamMember {
    teamId: string;
    userId: string;
    role: TeamMemberRole;
    user: {
        id: string;
        name: string;
        email: string;
        avatar?: string | null;
    };
}

export interface TeamDetails {
    id: string;
    name: string;
    slug: string;
    description?: string | null;
    logo?: string | null;
    ownerId: string;
    members: TeamMember[];
    subscription?: {
        plan?: {
            name: string;
        };
        status?: string;
    } | null;
}

interface TeamsListResponse {
    success: boolean;
    teams: TeamDetails[];
}

interface TeamResponse {
    success: boolean;
    team: TeamDetails;
}

export const teamsApi = {
    async listMyTeams() {
        const response = await apiClient.get<TeamsListResponse>('/teams');
        return response.teams;
    },

    async getTeam(teamId: string) {
        const response = await apiClient.get<TeamResponse>(`/teams/${teamId}`);
        return response.team;
    },

    async updateTeam(teamId: string, data: { name?: string; description?: string; logo?: string }) {
        const response = await apiClient.request<TeamResponse>(`/teams/${teamId}`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        });
        return response.team;
    },

    async inviteMember(teamId: string, data: { userId: string; role?: Exclude<TeamMemberRole, 'OWNER'> }) {
        const response = await apiClient.post<{ success: boolean; member: TeamMember }>(
            `/teams/${teamId}/members`,
            data,
        );
        return response.member;
    },

    async updateMemberRole(teamId: string, userId: string, role: Exclude<TeamMemberRole, 'OWNER'>) {
        const response = await apiClient.request<{ success: boolean; member: TeamMember }>(
            `/teams/${teamId}/members/${userId}`,
            {
                method: 'PATCH',
                body: JSON.stringify({ role }),
            },
        );
        return response.member;
    },

    async removeMember(teamId: string, userId: string) {
        await apiClient.delete<{ success: boolean; message: string }>(`/teams/${teamId}/members/${userId}`);
    },
};
