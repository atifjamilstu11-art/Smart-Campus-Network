import { useMemo, useState } from 'react';
import { History, LogIn, Shield, User } from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { formatDateTime } from '../../utils/dateRange';

type RoleFilter = 'all' | 'admin' | 'viewer';

export function ActivityLogsView() {
  const { loginLogs, timeFormat } = useNetwork();
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');

  const visibleLogs = useMemo(() => {
    if (roleFilter === 'all') return loginLogs;
    return loginLogs.filter((entry) => entry.role === roleFilter);
  }, [loginLogs, roleFilter]);

  const adminCount = useMemo(
    () => loginLogs.filter((entry) => entry.role === 'admin').length,
    [loginLogs]
  );
  const viewerCount = useMemo(
    () => loginLogs.filter((entry) => entry.role === 'viewer').length,
    [loginLogs]
  );

  const getInitials = (name: string) =>
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');

  return (
    <div className="space-y-6">
      {/* Header & Role Filter */}
      <section className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] text-[#0F2A4A]">
              <History className="h-6 w-6" strokeWidth={2} />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-[#0F2A4A]">
                Login Activity Log
              </h2>
              <p className="text-base text-[#64748B]">
                Tracks each Admin and Viewer sign-in session.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] p-1 self-start sm:self-auto">
            {(
              [
                { id: 'all' as const, label: 'All Logins' },
                { id: 'admin' as const, label: 'Admin' },
                { id: 'viewer' as const, label: 'Viewer' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleFilter(tab.id)}
                className={`rounded-md px-4 py-2 text-sm font-bold transition-colors whitespace-nowrap ${
                  roleFilter === tab.id
                    ? 'bg-[#0F2A4A] text-white'
                    : 'text-[#64748B] hover:text-[#0F2A4A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Summary Counts */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-[#64748B]">
            <span>Total Logins</span>
            <LogIn className="h-5 w-5 text-[#0F2A4A]" strokeWidth={2} />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">
            {loginLogs.length}
          </div>
        </div>

        <div className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-[#64748B]">
            <span>Admin Logins</span>
            <Shield className="h-5 w-5 text-[#0F2A4A]" strokeWidth={2} />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#0F2A4A] tabular-nums">
            {adminCount}
          </div>
        </div>

        <div className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-[#64748B]">
            <span>Viewer Logins</span>
            <User className="h-5 w-5 text-[#0F766E]" strokeWidth={2} />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#115E59] tabular-nums">
            {viewerCount}
          </div>
        </div>
      </section>

      {/* Login Records Table */}
      <section className="overflow-hidden rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF]">
        <div className="overflow-x-auto">
          {visibleLogs.length === 0 ? (
            <div className="px-6 py-12 text-center text-base text-[#64748B]">
              No login sessions recorded for this role yet.
            </div>
          ) : (
            <table className="w-full text-left text-base">
              <thead className="border-b-2 border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-6 py-4">User</th>
                  <th className="px-6 py-4">Role</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Activity</th>
                  <th className="px-6 py-4 text-right">Login Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {visibleLogs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white ${
                            entry.role === 'admin' ? 'bg-[#0F2A4A]' : 'bg-[#0F766E]'
                          }`}
                        >
                          {getInitials(entry.userName)}
                        </span>
                        <span className="font-bold text-[#1E293B]">{entry.userName}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex rounded-md border px-2.5 py-1 text-xs font-bold ${
                          entry.role === 'admin'
                            ? 'border-[#CBD5E1] bg-[#F1F5F9] text-[#0F2A4A]'
                            : 'border-[#5EEAD4] bg-[#F0FDFA] text-[#115E59]'
                        }`}
                      >
                        {entry.roleLabel}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-sm font-medium text-[#64748B]">
                      {entry.email}
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-[#1E293B]">Logged in</td>
                    <td className="px-6 py-4 text-right font-mono text-sm font-semibold text-[#64748B] tabular-nums">
                      {formatDateTime(entry.timestamp, timeFormat)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
