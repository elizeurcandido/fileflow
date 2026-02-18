'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';
import { TeamDetails, TeamMemberRole, teamsApi } from '@/lib/api/teams';

const manageableRoles: Array<Exclude<TeamMemberRole, 'OWNER'>> = ['ADMIN', 'MEMBER', 'VIEWER'];

export default function TeamPage() {
    const { user } = useAuth();
    const [team, setTeam] = useState<TeamDetails | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);

    const [inviteUserId, setInviteUserId] = useState('');
    const [inviteRole, setInviteRole] = useState<Exclude<TeamMemberRole, 'OWNER'>>('MEMBER');

    const [teamName, setTeamName] = useState('');
    const [teamDescription, setTeamDescription] = useState('');

    const currentMember = useMemo(
        () => team?.members?.find((member) => member.userId === user?.id),
        [team?.members, user?.id],
    );

    const canManage = currentMember?.role === 'OWNER' || currentMember?.role === 'ADMIN';

    const loadTeam = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            setFeedback(null);

            const teams = await teamsApi.listMyTeams();
            const selectedTeam = teams.find((t) => t.id === user?.tenantId) || teams[0];

            if (!selectedTeam) {
                setTeam(null);
                return;
            }

            const details = await teamsApi.getTeam(selectedTeam.id);
            setTeam(details);
            setTeamName(details.name);
            setTeamDescription(details.description || '');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao carregar equipe');
        } finally {
            setLoading(false);
        }
    }, [user?.tenantId]);

    useEffect(() => {
        loadTeam();
    }, [loadTeam]);

    async function handleSaveTeam() {
        if (!team) return;
        try {
            setSaving(true);
            setError(null);
            const updated = await teamsApi.updateTeam(team.id, {
                name: teamName,
                description: teamDescription,
            });
            setTeam(updated);
            setFeedback('Equipe atualizada com sucesso.');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao atualizar equipe');
        } finally {
            setSaving(false);
        }
    }

    async function handleInviteMember() {
        if (!team || !inviteUserId.trim()) return;
        try {
            setSaving(true);
            setError(null);
            await teamsApi.inviteMember(team.id, {
                userId: inviteUserId.trim(),
                role: inviteRole,
            });
            setInviteUserId('');
            setFeedback('Membro convidado com sucesso.');
            await loadTeam();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao convidar membro');
        } finally {
            setSaving(false);
        }
    }

    async function handleChangeRole(memberUserId: string, role: Exclude<TeamMemberRole, 'OWNER'>) {
        if (!team) return;
        try {
            setError(null);
            await teamsApi.updateMemberRole(team.id, memberUserId, role);
            await loadTeam();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao atualizar role');
        }
    }

    async function handleRemoveMember(memberUserId: string) {
        if (!team) return;
        try {
            setError(null);
            await teamsApi.removeMember(team.id, memberUserId);
            setFeedback('Membro removido com sucesso.');
            await loadTeam();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao remover membro');
        }
    }

    return (
        <div className="min-h-screen bg-gray-50 p-6">
            <div className="max-w-6xl mx-auto space-y-6">
                <div className="flex items-center justify-between">
                    <h1 className="text-3xl font-bold text-gray-900">Team</h1>
                    <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-primary-600 hover:underline">
                        <ArrowLeft className="w-4 h-4" />
                        Back to Dashboard
                    </Link>
                </div>

                {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
                {feedback && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{feedback}</div>}

                {loading ? (
                    <div className="rounded-lg bg-white p-8 text-center text-gray-600">Loading team...</div>
                ) : !team ? (
                    <div className="rounded-lg bg-white p-8 text-center text-gray-600">No team found for your account.</div>
                ) : (
                    <>
                        <section className="rounded-lg bg-white p-6 shadow">
                            <h2 className="mb-4 text-lg font-semibold text-gray-900">Team settings</h2>
                            <div className="grid gap-4 md:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-gray-700">Team name</label>
                                    <input
                                        value={teamName}
                                        onChange={(e) => setTeamName(e.target.value)}
                                        disabled={!canManage || saving}
                                        className="w-full rounded-lg border px-3 py-2 text-sm disabled:bg-gray-100"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-gray-700">Description</label>
                                    <input
                                        value={teamDescription}
                                        onChange={(e) => setTeamDescription(e.target.value)}
                                        disabled={!canManage || saving}
                                        className="w-full rounded-lg border px-3 py-2 text-sm disabled:bg-gray-100"
                                    />
                                </div>
                            </div>

                            <div className="mt-4 flex items-center justify-between">
                                <p className="text-sm text-gray-500">
                                    Plan: <span className="font-medium text-gray-700">{team.subscription?.plan?.name || 'N/A'}</span>
                                </p>
                                <button
                                    onClick={handleSaveTeam}
                                    disabled={!canManage || saving}
                                    className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                                >
                                    Save settings
                                </button>
                            </div>
                        </section>

                        <section className="rounded-lg bg-white p-6 shadow">
                            <h2 className="mb-4 text-lg font-semibold text-gray-900">Members</h2>

                            {canManage && (
                                <div className="mb-5 grid gap-3 rounded-lg border bg-gray-50 p-4 md:grid-cols-[1fr_auto_auto]">
                                    <input
                                        value={inviteUserId}
                                        onChange={(e) => setInviteUserId(e.target.value)}
                                        placeholder="User ID"
                                        className="rounded-lg border px-3 py-2 text-sm"
                                    />
                                    <select
                                        value={inviteRole}
                                        onChange={(e) => setInviteRole(e.target.value as Exclude<TeamMemberRole, 'OWNER'>)}
                                        className="rounded-lg border px-3 py-2 text-sm"
                                    >
                                        {manageableRoles.map((role) => (
                                            <option key={role} value={role}>{role}</option>
                                        ))}
                                    </select>
                                    <button
                                        onClick={handleInviteMember}
                                        disabled={saving || !inviteUserId.trim()}
                                        className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                                    >
                                        Invite
                                    </button>
                                </div>
                            )}

                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-4 py-2 text-left text-xs font-medium uppercase text-gray-500">Name</th>
                                            <th className="px-4 py-2 text-left text-xs font-medium uppercase text-gray-500">Email</th>
                                            <th className="px-4 py-2 text-left text-xs font-medium uppercase text-gray-500">Role</th>
                                            <th className="px-4 py-2 text-right text-xs font-medium uppercase text-gray-500">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {team.members.map((member) => (
                                            <tr key={member.userId}>
                                                <td className="px-4 py-3 text-sm font-medium text-gray-900">{member.user.name}</td>
                                                <td className="px-4 py-3 text-sm text-gray-600">{member.user.email}</td>
                                                <td className="px-4 py-3 text-sm text-gray-700">
                                                    {canManage && member.role !== 'OWNER' ? (
                                                        <select
                                                            value={member.role}
                                                            onChange={(e) =>
                                                                handleChangeRole(
                                                                    member.userId,
                                                                    e.target.value as Exclude<TeamMemberRole, 'OWNER'>,
                                                                )
                                                            }
                                                            className="rounded border px-2 py-1 text-xs"
                                                        >
                                                            {manageableRoles.map((role) => (
                                                                <option key={role} value={role}>{role}</option>
                                                            ))}
                                                        </select>
                                                    ) : (
                                                        <span className="rounded bg-gray-100 px-2 py-1 text-xs font-medium">
                                                            {member.role}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-right text-sm">
                                                    {canManage && member.role !== 'OWNER' && member.userId !== user?.id && (
                                                        <button
                                                            onClick={() => handleRemoveMember(member.userId)}
                                                            className="text-red-600 hover:underline"
                                                        >
                                                            Remove
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    </>
                )}
            </div>
        </div>
    );
}
