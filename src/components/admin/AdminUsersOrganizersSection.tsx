import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Eye,
  Mic,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import type {
  CommunityEvent,
  OrganizerProfile,
  PaymentTransactionRecord,
  PreacherProfile,
  UserProfile,
} from '../../types';
import { WORLDWIDE_COUNTRIES } from '../../data/adminSeedData';
import { UniversalImageUploader } from '../UniversalImageUploader';
import { VerifiedOrganizerBadge } from '../VerifiedOrganizerBadge';
import {
  AdminPaginationBar,
  formatAdminTimestamp,
  formatCurrencyAmount,
  StatusIndicator,
} from './AdminShared';

// ============================================================================
// SCREEN 10 & 11: USERS LISTING & USER PROFILE DETAILS
// ============================================================================
export function AdminUsersDirectorySection({
  users,
  events,
  transactions,
  isPlatformOwner,
  canViewFinancials,
  onUpdateUserRole,
  onUpdateUserLimit,
  onToggleVerifiedOrganizer,
  onOpenEventDetails,
}: {
  users: UserProfile[];
  events: CommunityEvent[];
  transactions: PaymentTransactionRecord[];
  isPlatformOwner: boolean;
  canViewFinancials: boolean;
  onUpdateUserRole: (uid: string, role: UserProfile['role'], isActive: boolean) => Promise<void>;
  onUpdateUserLimit?: (uid: string, dailySubmissionLimit: number) => Promise<void>;
  onToggleVerifiedOrganizer?: (uid: string, verified: boolean) => Promise<void>;
  onOpenEventDetails: (ev: CommunityEvent) => void;
}) {
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'verified'>('all');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [limitDrafts, setLimitDrafts] = useState<Record<string, string>>({});
  const [savingLimitUid, setSavingLimitUid] = useState<string | null>(null);
  const [togglingVerifyUid, setTogglingVerifyUid] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 8;

  const activeSelectedUser = useMemo(
    () =>
      selectedUser
        ? users.find((u) => u.uid === selectedUser.uid) || selectedUser
        : null,
    [selectedUser, users]
  );

  const handleSaveUserLimit = async (u: UserProfile) => {
    if (!onUpdateUserLimit) return;
    const rawVal = limitDrafts[u.uid] ?? String(u.dailySubmissionLimit ?? 3);
    const parsed = Math.min(100, Math.max(1, Math.round(Number(rawVal) || 3)));
    setSavingLimitUid(u.uid);
    try {
      await onUpdateUserLimit(u.uid, parsed);
      setLimitDrafts((prev) => ({ ...prev, [u.uid]: String(parsed) }));
    } finally {
      setSavingLimitUid(null);
    }
  };

  const handleToggleVerifyUser = async (u: UserProfile) => {
    if (!onToggleVerifiedOrganizer) return;
    setTogglingVerifyUid(u.uid);
    try {
      await onToggleVerifiedOrganizer(u.uid, !u.isVerifiedOrganizer);
    } finally {
      setTogglingVerifyUid(null);
    }
  };

  const uniqueCities = useMemo(
    () => Array.from(new Set(users.map((u) => u.city).filter(Boolean))).sort(),
    [users]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (countryFilter !== 'all' && (u.country || 'India') !== countryFilter) return false;
      if (cityFilter !== 'all' && u.city !== cityFilter) return false;
      if (statusFilter === 'active' && !u.isActive) return false;
      if (statusFilter === 'suspended' && u.isActive) return false;
      if (statusFilter === 'verified' && !u.isVerifiedOrganizer) return false;
      if (q) {
        const hay = `${u.displayName} ${u.email || ''} ${u.mobileNumber || ''} ${u.city} ${u.role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, search, countryFilter, cityFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Screen 11: User Profile Details
  if (activeSelectedUser) {
    const userEvents = events.filter(
      (e) => e.organizerId === activeSelectedUser.uid || e.createdBy === activeSelectedUser.uid
    );
    const userTxns = transactions.filter((t) => t.userId === activeSelectedUser.uid);
    const isAdminOrOwnerUser =
      activeSelectedUser.role === 'admin' || activeSelectedUser.role === 'owner';
    const canToggleVerifySelected =
      Boolean(onToggleVerifiedOrganizer) &&
      (isPlatformOwner || !isAdminOrOwnerUser);
    const currentLimitVal =
      limitDrafts[activeSelectedUser.uid] ?? String(activeSelectedUser.dailySubmissionLimit ?? 3);

    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedUser(null)}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Users</span>
            </button>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-[#252525]">{activeSelectedUser.displayName}</h2>
                {activeSelectedUser.isVerifiedOrganizer && (
                  <VerifiedOrganizerBadge size="sm" showLabel />
                )}
              </div>
              <p className="text-xs text-[#5B666B]">
                {activeSelectedUser.city}, {activeSelectedUser.country || 'India'} · Role: {activeSelectedUser.role}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {canToggleVerifySelected && (
              <button
                type="button"
                disabled={togglingVerifyUid === activeSelectedUser.uid}
                onClick={() => void handleToggleVerifyUser(activeSelectedUser)}
                className={`h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 ${
                  activeSelectedUser.isVerifiedOrganizer
                    ? 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    : 'bg-[#15803D] text-white hover:bg-[#166534]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {togglingVerifyUid === activeSelectedUser.uid
                    ? 'Updating...'
                    : activeSelectedUser.isVerifiedOrganizer
                    ? 'Remove Verified'
                    : 'Mark Verified'}
                </span>
              </button>
            )}
            {activeSelectedUser.role !== 'owner' && (
              <button
                type="button"
                onClick={() =>
                  void onUpdateUserRole(
                    activeSelectedUser.uid,
                    activeSelectedUser.role,
                    !activeSelectedUser.isActive
                  )
                }
                className={`h-9 px-3.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  activeSelectedUser.isActive
                    ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                    : 'bg-[#075C43] text-white hover:bg-[#054635]'
                }`}
              >
                {activeSelectedUser.isActive ? 'Block User' : 'Unblock User'}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-3 text-xs">
            <div className="flex items-center gap-3">
              {activeSelectedUser.photoUrl ? (
                <img
                  src={activeSelectedUser.photoUrl}
                  alt={activeSelectedUser.displayName}
                  className="w-14 h-14 rounded-full object-cover border border-[#E5DFCF]"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-[#075C43] text-white font-bold flex items-center justify-center text-lg">
                  {activeSelectedUser.displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <div className="text-sm font-bold text-[#252525]">{activeSelectedUser.displayName}</div>
                <StatusIndicator
                  label={activeSelectedUser.isActive ? 'Active Account' : 'Blocked'}
                  tone={activeSelectedUser.isActive ? 'emerald' : 'red'}
                />
              </div>
            </div>
            <div className="pt-3 border-t border-[#F1ECE0] space-y-2">
              <div className="flex justify-between">
                <span className="text-[#5B666B]">Email</span>
                <span className="font-medium text-[#252525]">{activeSelectedUser.email || 'Private (Verified)'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5B666B]">Mobile</span>
                <span className="font-medium text-[#252525]">{activeSelectedUser.mobileNumber || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5B666B]">Location</span>
                <span className="font-medium text-[#252525]">
                  {activeSelectedUser.city}, {activeSelectedUser.country || 'India'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5B666B]">Preferred Language</span>
                <span className="font-medium uppercase">{activeSelectedUser.preferredLanguage}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5B666B]">Registered</span>
                <span className="tabular-nums">{formatAdminTimestamp(activeSelectedUser.createdAt)}</span>
              </div>
              <div className="pt-2 border-t border-[#F1ECE0] space-y-1.5">
                <span className="text-[#5B666B] block font-semibold">Daily Listing Limit</span>
                {isAdminOrOwnerUser ? (
                  <div className="text-xs font-semibold text-[#075C43]">
                    Unlimited (Admin Exempt)
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={currentLimitVal}
                      onChange={(e) =>
                        setLimitDrafts((prev) => ({
                          ...prev,
                          [activeSelectedUser.uid]: e.target.value,
                        }))
                      }
                      className="w-20 h-8 px-2.5 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-semibold tabular-nums"
                    />
                    <button
                      type="button"
                      disabled={savingLimitUid === activeSelectedUser.uid || !onUpdateUserLimit}
                      onClick={() => void handleSaveUserLimit(activeSelectedUser)}
                      className="h-8 px-3 rounded-lg bg-[#075C43] text-white text-xs font-semibold cursor-pointer disabled:opacity-55"
                    >
                      {savingLimitUid === activeSelectedUser.uid ? 'Saving...' : 'Save Limit'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-5">
            <div className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#252525]">
                Event Publishing History ({userEvents.length})
              </h3>
              <div className="divide-y divide-[#F1ECE0] text-xs">
                {userEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onOpenEventDetails(ev)}
                    className="w-full py-2.5 flex items-center justify-between hover:bg-[#FAF8F1] px-2 -mx-2 rounded-lg text-left cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold text-[#252525]">{ev.title}</div>
                      <div className="text-[#5B666B]">
                        {ev.categoryName} · {ev.city} · {ev.eventDate}
                      </div>
                    </div>
                    <StatusIndicator
                      label={ev.status}
                      tone={ev.status === 'published' ? 'emerald' : 'gold'}
                    />
                  </button>
                ))}
                {userEvents.length === 0 && (
                  <p className="text-xs text-[#5B666B] py-3">No events published by this user.</p>
                )}
              </div>
            </div>

            {canViewFinancials && (
              <div className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#252525]">
                  Payment & Listing History ({userTxns.length})
                </h3>
                <div className="divide-y divide-[#F1ECE0] text-xs">
                  {userTxns.map((t) => (
                    <div key={t.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-[#252525]">{t.eventTitle}</div>
                        <div className="text-[#5B666B]">
                          {t.invoiceNumber} · {t.paymentGateway}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-bold">{formatCurrencyAmount(t.amount, t.currency)}</div>
                        <div className="text-[#5B666B]">{t.status}</div>
                      </div>
                    </div>
                  ))}
                  {userTxns.length === 0 && (
                    <p className="text-xs text-[#5B666B] py-3">No payment records linked to this user.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#252525]">Registered Users</h2>
          <p className="text-xs text-[#5B666B] tabular-nums">
            {filtered.length} users · Manage access roles, account status, and publishing history
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#5B666B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email, city..."
            className="w-full h-9 pl-8 pr-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
          />
        </div>
        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
        >
          <option value="all">All Countries</option>
          {WORLDWIDE_COUNTRIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
        >
          <option value="all">All Cities</option>
          {uniqueCities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'all' | 'active' | 'suspended' | 'verified');
            setPage(1);
          }}
          className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="verified">Verified Organizers</option>
          <option value="active">Active</option>
          <option value="suspended">Blocked</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-[#E5DFCF] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF8F1] border-b border-[#E5DFCF] text-[#5B666B] font-semibold">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-3">Country / City</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Daily Limit</th>
                <th className="py-3 px-3">Events Published</th>
                <th className="py-3 px-3">Registered</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1ECE0]">
              {paged.map((u) => {
                const evCount = events.filter(
                  (e) => e.organizerId === u.uid || e.createdBy === u.uid
                ).length;
                const isAdminOrOwner = u.role === 'admin' || u.role === 'owner';
                const limitInputValue =
                  limitDrafts[u.uid] ?? String(u.dailySubmissionLimit ?? 3);
                return (
                  <tr key={u.uid} className="hover:bg-[#FAF8F1]/60">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        {u.photoUrl ? (
                          <img
                            src={u.photoUrl}
                            alt={u.displayName}
                            className="w-8 h-8 rounded-full object-cover border border-[#E5DFCF]"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#075C43]/15 text-[#075C43] font-bold flex items-center justify-center">
                            {u.displayName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-[#252525] flex items-center gap-1.5 flex-wrap">
                            <span>{u.displayName}</span>
                            {u.isVerifiedOrganizer && <VerifiedOrganizerBadge size="xs" />}
                          </div>
                          <div className="text-[11px] text-[#5B666B]">{u.email || u.uid.slice(0, 12)}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      {u.city}, {u.country || 'India'}
                    </td>
                    <td className="py-3 px-3">
                      <select
                        disabled={u.role === 'owner' || (!isPlatformOwner && u.role === 'admin')}
                        value={u.role}
                        onChange={(e) =>
                          void onUpdateUserRole(
                            u.uid,
                            e.target.value as UserProfile['role'],
                            u.isActive
                          )
                        }
                        className="h-8 px-2 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-medium capitalize"
                      >
                        <option value="member">Member</option>
                        <option value="organizer">Organizer</option>
                        {(isPlatformOwner || u.role === 'admin') && <option value="admin">Admin</option>}
                        {u.role === 'owner' && <option value="owner">Owner</option>}
                      </select>
                    </td>
                    <td className="py-3 px-3">
                      {isAdminOrOwner ? (
                        <span className="inline-flex px-2 py-0.5 rounded-md bg-[#075C43]/10 text-[#075C43] text-[11px] font-semibold">
                          Unlimited
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            max={100}
                            aria-label={`Daily submission limit for ${u.displayName}`}
                            value={limitInputValue}
                            onChange={(e) =>
                              setLimitDrafts((prev) => ({
                                ...prev,
                                [u.uid]: e.target.value,
                              }))
                            }
                            className="w-14 h-7 px-2 rounded-lg border border-[#E5DFCF] bg-[#FAF8F1] text-xs tabular-nums"
                          />
                          <button
                            type="button"
                            disabled={savingLimitUid === u.uid || !onUpdateUserLimit}
                            onClick={() => void handleSaveUserLimit(u)}
                            className="h-7 px-2 rounded-lg border border-[#E5DFCF] hover:bg-[#075C43] hover:text-white text-[11px] font-semibold cursor-pointer disabled:opacity-55 transition-colors"
                          >
                            {savingLimitUid === u.uid ? '...' : 'Set'}
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 font-semibold tabular-nums">{evCount}</td>
                    <td className="py-3 px-3 text-[#5B666B] tabular-nums">
                      {formatAdminTimestamp(u.createdAt)}
                    </td>
                    <td className="py-3 px-3">
                      <StatusIndicator
                        label={u.isActive ? 'Active' : 'Blocked'}
                        tone={u.isActive ? 'emerald' : 'red'}
                      />
                    </td>
                    <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedUser(u)}
                        className="h-8 px-2.5 rounded-lg border border-[#E5DFCF] hover:bg-[#FAF8F1] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3 h-3 text-[#075C43]" />
                        <span>Profile</span>
                      </button>
                      {(isPlatformOwner || !isAdminOrOwner) && onToggleVerifiedOrganizer && (
                        <button
                          type="button"
                          disabled={togglingVerifyUid === u.uid}
                          onClick={() => void handleToggleVerifyUser(u)}
                          className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-55 ${
                            u.isVerifiedOrganizer
                              ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                              : 'border-[#15803D]/30 bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0]'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3" />
                          <span>
                            {togglingVerifyUid === u.uid
                              ? '...'
                              : u.isVerifiedOrganizer
                              ? 'Remove Verified'
                              : 'Mark Verified'}
                          </span>
                        </button>
                      )}
                      {u.role !== 'owner' && (
                        <button
                          type="button"
                          onClick={() => void onUpdateUserRole(u.uid, u.role, !u.isActive)}
                          className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            u.isActive
                              ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                              : 'border-[#075C43]/30 bg-[#075C43]/10 text-[#075C43] hover:bg-[#075C43]/20'
                          }`}
                        >
                          {u.isActive ? (
                            <UserX className="w-3 h-3 text-red-600" />
                          ) : (
                            <UserCheck className="w-3 h-3 text-[#075C43]" />
                          )}
                          <span>{u.isActive ? 'Block' : 'Unblock'}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {paged.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#5B666B]">
                    No registered users match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <AdminPaginationBar
          page={safePage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

// ============================================================================
// SCREEN 12 & 13: ORGANIZERS DIRECTORY & PROFILE
// ============================================================================
export function AdminOrganizersSection({
  organizers,
  events,
  users = [],
  onSaveOrganizer,
  onDeleteOrganizer,
  onToggleOrganizerVerified,
  onOpenEventDetails,
}: {
  organizers: OrganizerProfile[];
  events: CommunityEvent[];
  users?: UserProfile[];
  onSaveOrganizer: (input: Omit<OrganizerProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  onDeleteOrganizer: (id: string) => Promise<void>;
  onToggleOrganizerVerified?: (org: OrganizerProfile, verified: boolean) => Promise<void>;
  onOpenEventDetails: (ev: CommunityEvent) => void;
}) {
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('all');
  const [selectedOrg, setSelectedOrg] = useState<OrganizerProfile | null>(null);
  const [editingOrg, setEditingOrg] = useState<Partial<OrganizerProfile> | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingOrgId, setTogglingOrgId] = useState<string | null>(null);

  const activeSelectedOrg = useMemo(
    () =>
      selectedOrg
        ? organizers.find((o) => o.id === selectedOrg.id) || selectedOrg
        : null,
    [selectedOrg, organizers]
  );

  const sortedUsers = useMemo(
    () => [...users].sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [users]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return organizers.filter((o) => {
      if (countryFilter !== 'all' && o.country !== countryFilter) return false;
      if (q) {
        const hay = `${o.name} ${o.organizationName} ${o.city} ${o.country} ${o.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [organizers, search, countryFilter]);

  const openEditor = (org?: OrganizerProfile) => {
    setEditingOrg(
      org
        ? { ...org, verified: Boolean(org.verified), linkedUid: org.linkedUid || '' }
        : {
            name: '',
            organizationName: '',
            logoUrl: '',
            contactPerson: '',
            mobile: '',
            email: '',
            country: 'India',
            state: '',
            city: 'Mumbai',
            address: '',
            totalEvents: 0,
            activeListings: 0,
            status: 'active',
            verified: false,
            linkedUid: '',
          }
    );
  };

  const handleToggleOrgVerify = async (org: OrganizerProfile) => {
    const nextVerified = !org.verified;
    setTogglingOrgId(org.id);
    try {
      if (onToggleOrganizerVerified) {
        await onToggleOrganizerVerified(org, nextVerified);
      } else {
        await onSaveOrganizer({
          ...org,
          verified: nextVerified,
        });
      }
    } finally {
      setTogglingOrgId(null);
    }
  };

  if (activeSelectedOrg) {
    const orgEvents = events.filter(
      (e) =>
        e.organizerId === activeSelectedOrg.id ||
        (activeSelectedOrg.linkedUid &&
          (e.organizerId === activeSelectedOrg.linkedUid || e.createdBy === activeSelectedOrg.linkedUid)) ||
        (e.organizerName || '').toLowerCase().includes(activeSelectedOrg.organizationName.toLowerCase())
    );
    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedOrg(null)}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Organizers</span>
            </button>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-[#252525]">{activeSelectedOrg.organizationName}</h2>
                {activeSelectedOrg.verified && <VerifiedOrganizerBadge size="sm" showLabel />}
              </div>
              <p className="text-xs text-[#5B666B]">
                {activeSelectedOrg.city}, {activeSelectedOrg.country} · Contact: {activeSelectedOrg.contactPerson}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={togglingOrgId === activeSelectedOrg.id}
              onClick={() => void handleToggleOrgVerify(activeSelectedOrg)}
              className={`h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 ${
                activeSelectedOrg.verified
                  ? 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                  : 'bg-[#15803D] text-white hover:bg-[#166534]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {togglingOrgId === activeSelectedOrg.id
                  ? 'Updating...'
                  : activeSelectedOrg.verified
                  ? 'Remove Verified'
                  : 'Mark Verified'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => openEditor(activeSelectedOrg)}
              className="h-9 px-3.5 rounded-xl bg-[#075C43] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Organizer</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-2.5 text-xs">
            <div className="flex items-center gap-3 pb-2 border-b border-[#F1ECE0]">
              {activeSelectedOrg.logoUrl ? (
                <img src={activeSelectedOrg.logoUrl} alt={activeSelectedOrg.organizationName} className="w-12 h-12 rounded-xl object-cover" />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-[#075C43]/10 text-[#075C43] flex items-center justify-center">
                  <Building2 className="w-6 h-6" />
                </div>
              )}
              <div>
                <div className="font-bold text-[#252525] text-sm">{activeSelectedOrg.name}</div>
                <StatusIndicator
                  label={activeSelectedOrg.status === 'active' ? 'Active Committee' : 'Suspended'}
                  tone={activeSelectedOrg.status === 'active' ? 'emerald' : 'red'}
                />
              </div>
            </div>
            <div className="flex justify-between"><span className="text-[#5B666B]">Mobile</span><span className="font-medium">{activeSelectedOrg.mobile}</span></div>
            <div className="flex justify-between"><span className="text-[#5B666B]">Email</span><span className="font-medium">{activeSelectedOrg.email}</span></div>
            <div className="flex justify-between"><span className="text-[#5B666B]">Address</span><span className="font-medium text-right max-w-[180px]">{activeSelectedOrg.address}</span></div>
            <div className="flex justify-between"><span className="text-[#5B666B]">Total / Active</span><span className="font-bold tabular-nums">{activeSelectedOrg.totalEvents} / {activeSelectedOrg.activeListings}</span></div>
          </div>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-[#E5DFCF] p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#252525]">Organizer Events ({orgEvents.length})</h3>
            <div className="divide-y divide-[#F1ECE0] text-xs">
              {orgEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onOpenEventDetails(ev)}
                  className="w-full py-2.5 flex items-center justify-between hover:bg-[#FAF8F1] px-2 -mx-2 rounded-lg text-left cursor-pointer"
                >
                  <div>
                    <div className="font-semibold text-[#252525]">{ev.title}</div>
                    <div className="text-[#5B666B]">{ev.categoryName} · {ev.eventDate} · {ev.venueName}</div>
                  </div>
                  <StatusIndicator label={ev.status} tone={ev.status === 'published' ? 'emerald' : 'gold'} />
                </button>
              ))}
              {orgEvents.length === 0 && (
                <p className="text-xs text-[#5B666B] py-4">No events mapped directly in live list yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#252525]">Organizers & Imambargah Committees</h2>
          <p className="text-xs text-[#5B666B]">
            Worldwide verified organizers publishing Majalis, Jashans, and Juloos listings
          </p>
        </div>
        <button
          type="button"
          onClick={() => openEditor()}
          className="h-9 px-4 rounded-xl bg-[#075C43] hover:bg-[#054635] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Organizer</span>
        </button>
      </div>

      {editingOrg && (
        <div className="bg-white rounded-2xl border border-[#075C43]/35 p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#252525]">
              {editingOrg.id ? 'Edit Organizer' : 'Add Worldwide Organizer'}
            </h3>
            <button type="button" onClick={() => setEditingOrg(null)} className="text-[#5B666B] cursor-pointer">
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Organizer / Lead Name *"
              value={editingOrg.name || ''}
              onChange={(e) => setEditingOrg({ ...editingOrg, name: e.target.value })}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            />
            <input
              type="text"
              placeholder="Organization / Imambargah Name *"
              value={editingOrg.organizationName || ''}
              onChange={(e) => setEditingOrg({ ...editingOrg, organizationName: e.target.value })}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            />
            <input
              type="text"
              placeholder="Contact Person *"
              value={editingOrg.contactPerson || ''}
              onChange={(e) => setEditingOrg({ ...editingOrg, contactPerson: e.target.value })}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            />
            <input
              type="text"
              placeholder="Mobile Number *"
              value={editingOrg.mobile || ''}
              onChange={(e) => setEditingOrg({ ...editingOrg, mobile: e.target.value })}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            />
            <input
              type="email"
              placeholder="Email Address"
              value={editingOrg.email || ''}
              onChange={(e) => setEditingOrg({ ...editingOrg, email: e.target.value })}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            />
            <select
              value={editingOrg.country || 'India'}
              onChange={(e) => setEditingOrg({ ...editingOrg, country: e.target.value })}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            >
              {WORLDWIDE_COUNTRIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="City *"
              value={editingOrg.city || ''}
              onChange={(e) => setEditingOrg({ ...editingOrg, city: e.target.value })}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            />
            <input
              type="text"
              placeholder="Address"
              value={editingOrg.address || ''}
              onChange={(e) => setEditingOrg({ ...editingOrg, address: e.target.value })}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            />
            <select
              value={editingOrg.status || 'active'}
              onChange={(e) =>
                setEditingOrg({ ...editingOrg, status: e.target.value as 'active' | 'suspended' })
              }
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            >
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
            {sortedUsers.length > 0 && (
              <select
                value={editingOrg.linkedUid || ''}
                onChange={(e) => setEditingOrg({ ...editingOrg, linkedUid: e.target.value })}
                className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] sm:col-span-2"
              >
                <option value="">Linked User Account (Optional — syncs auto-approve)</option>
                {sortedUsers.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.displayName} ({u.city}{u.email ? ` · ${u.email}` : ''})
                  </option>
                ))}
              </select>
            )}
            <label className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editingOrg.verified)}
                onChange={(e) => setEditingOrg({ ...editingOrg, verified: e.target.checked })}
                className="w-4 h-4 accent-[#15803D]"
              />
              <span className="font-semibold text-[#15803D]">
                Verified Masjid / Anjuman
              </span>
            </label>
          </div>
          <UniversalImageUploader
            preset="businessLogo"
            value={editingOrg.logoUrl || ''}
            onChange={(url) => setEditingOrg({ ...editingOrg, logoUrl: url })}
            onRemove={() => setEditingOrg({ ...editingOrg, logoUrl: '' })}
            label="Organization Logo (Optional)"
            maxDataUrlLength={350000}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditingOrg(null)} className="h-9 px-3 rounded-xl border border-[#E5DFCF] cursor-pointer">
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                if (!editingOrg.name?.trim() || !editingOrg.organizationName?.trim()) return;
                setSaving(true);
                try {
                  await onSaveOrganizer({
                    id: editingOrg.id,
                    name: editingOrg.name.trim(),
                    organizationName: editingOrg.organizationName.trim(),
                    logoUrl: editingOrg.logoUrl || undefined,
                    contactPerson: editingOrg.contactPerson || editingOrg.name,
                    mobile: editingOrg.mobile || '',
                    email: editingOrg.email || '',
                    country: editingOrg.country || 'India',
                    state: editingOrg.state || '',
                    city: editingOrg.city || 'Mumbai',
                    address: editingOrg.address || '',
                    totalEvents: editingOrg.totalEvents ?? 0,
                    activeListings: editingOrg.activeListings ?? 0,
                    status: editingOrg.status || 'active',
                    verified: Boolean(editingOrg.verified),
                    linkedUid: editingOrg.linkedUid?.trim() || undefined,
                  });
                  setEditingOrg(null);
                } finally {
                  setSaving(false);
                }
              }}
              className="h-9 px-4 rounded-xl bg-[#075C43] text-white font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Organizer'}
            </button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#5B666B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search organization, lead, city..."
            className="w-full h-9 pl-8 pr-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
          />
        </div>
        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
        >
          <option value="all">All Countries</option>
          {WORLDWIDE_COUNTRIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-[#E5DFCF] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF8F1] border-b border-[#E5DFCF] text-[#5B666B] font-semibold">
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-3">Contact Person</th>
                <th className="py-3 px-3">Location</th>
                <th className="py-3 px-3">Events (Total / Active)</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1ECE0]">
              {filtered.map((o) => (
                <tr key={o.id} className="hover:bg-[#FAF8F1]/60">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      {o.logoUrl ? (
                        <img src={o.logoUrl} alt={o.organizationName} className="w-9 h-9 rounded-lg object-cover border border-[#E5DFCF]" />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-[#075C43]/10 text-[#075C43] flex items-center justify-center font-bold">
                          <Building2 className="w-4 h-4" />
                        </div>
                      )}
                      <div>
                        <div className="font-semibold text-[#252525] flex items-center gap-1.5 flex-wrap">
                          <span>{o.organizationName}</span>
                          {o.verified && <VerifiedOrganizerBadge size="xs" />}
                        </div>
                        <div className="text-[11px] text-[#5B666B]">{o.name}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div>{o.contactPerson}</div>
                    <div className="text-[11px] text-[#5B666B]">{o.mobile} · {o.email}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div>{o.city}, {o.country}</div>
                    <div className="text-[11px] text-[#5B666B] max-w-[160px] truncate">{o.address}</div>
                  </td>
                  <td className="py-3 px-3 font-semibold tabular-nums">
                    {o.totalEvents} total · {o.activeListings} live
                  </td>
                  <td className="py-3 px-3">
                    <StatusIndicator
                      label={o.status === 'active' ? 'Active' : 'Suspended'}
                      tone={o.status === 'active' ? 'emerald' : 'red'}
                    />
                  </td>
                  <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                    <button
                      type="button"
                      disabled={togglingOrgId === o.id}
                      onClick={() => void handleToggleOrgVerify(o)}
                      className={`h-8 px-2.5 rounded-lg border font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-55 ${
                        o.verified
                          ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                          : 'border-[#15803D]/30 bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0]'
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      <span>
                        {togglingOrgId === o.id
                          ? '...'
                          : o.verified
                          ? 'Remove Verified'
                          : 'Mark Verified'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedOrg(o)}
                      className="h-8 px-2.5 rounded-lg border border-[#E5DFCF] hover:bg-[#FAF8F1] font-semibold cursor-pointer"
                    >
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditor(o)}
                      className="h-8 px-2.5 rounded-lg border border-[#E5DFCF] hover:bg-[#FAF8F1] font-semibold cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void onSaveOrganizer({
                          ...o,
                          status: o.status === 'active' ? 'suspended' : 'active',
                        })
                      }
                      className="h-8 px-2.5 rounded-lg border border-[#E5DFCF] hover:bg-amber-50 font-semibold cursor-pointer"
                    >
                      {o.status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteOrganizer(o.id)}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SCREEN 14: PREACHERS DATABASE MANAGEMENT
// ============================================================================
export function AdminPreachersSection({
  preachers,
  events,
  onSavePreacher,
  onDeletePreacher,
}: {
  preachers: PreacherProfile[];
  events: CommunityEvent[];
  onSavePreacher: (input: Omit<PreacherProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  onDeletePreacher: (id: string) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [editing, setEditing] = useState<Partial<PreacherProfile> | null>(null);
  const [languagesText, setLanguagesText] = useState('Urdu, English');
  const [saving, setSaving] = useState(false);

  const uniqueCities = useMemo(
    () => Array.from(new Set(preachers.map((p) => p.city).filter(Boolean))).sort(),
    [preachers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return preachers.filter((p) => {
      if (countryFilter !== 'all' && p.country !== countryFilter) return false;
      if (cityFilter !== 'all' && p.city !== cityFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.biography} ${p.city} ${p.country} ${p.languages.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [preachers, search, countryFilter, cityFilter]);

  const openEditor = (p?: PreacherProfile) => {
    if (p) {
      setEditing({ ...p });
      setLanguagesText(p.languages.join(', '));
    } else {
      setEditing({
        name: '',
        photoUrl: '',
        biography: '',
        country: 'India',
        city: 'Mumbai',
        languages: ['Urdu', 'English'],
        contactInfo: '',
        status: 'active',
      });
      setLanguagesText('Urdu, English');
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#252525]">Preachers & Scholars Database</h2>
          <p className="text-xs text-[#5B666B]">
            Searchable directory of Maulana, Zakir, and lecturers — directly selectable when creating events
          </p>
        </div>
        <button
          type="button"
          onClick={() => openEditor()}
          className="h-9 px-4 rounded-xl bg-[#075C43] hover:bg-[#054635] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Preacher</span>
        </button>
      </div>

      {editing && (
        <div className="bg-white rounded-2xl border border-[#075C43]/35 p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#252525]">
              {editing.id ? `Edit Scholar: ${editing.name}` : 'Add New Preacher / Scholar'}
            </h3>
            <button type="button" onClick={() => setEditing(null)} className="text-[#5B666B] cursor-pointer">
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Preacher Full Name *"
              value={editing.name || ''}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            />
            <select
              value={editing.country || 'India'}
              onChange={(e) => setEditing({ ...editing, country: e.target.value })}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            >
              {WORLDWIDE_COUNTRIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="City *"
              value={editing.city || ''}
              onChange={(e) => setEditing({ ...editing, city: e.target.value })}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            />
            <input
              type="text"
              placeholder="Languages (comma separated)"
              value={languagesText}
              onChange={(e) => setLanguagesText(e.target.value)}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            />
            <input
              type="text"
              placeholder="Contact Info (Optional)"
              value={editing.contactInfo || ''}
              onChange={(e) => setEditing({ ...editing, contactInfo: e.target.value })}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            />
            <select
              value={editing.status || 'active'}
              onChange={(e) => setEditing({ ...editing, status: e.target.value as 'active' | 'inactive' })}
              className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <textarea
              rows={2}
              placeholder="Short Biography & Topics *"
              value={editing.biography || ''}
              onChange={(e) => setEditing({ ...editing, biography: e.target.value })}
              className="sm:col-span-3 p-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1]"
            />
          </div>
          <UniversalImageUploader
            preset="inteqalPortrait"
            value={editing.photoUrl || ''}
            onChange={(url) => setEditing({ ...editing, photoUrl: url })}
            onRemove={() => setEditing({ ...editing, photoUrl: '' })}
            label="Scholar Photo (Optional)"
            maxDataUrlLength={350000}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="h-9 px-3 rounded-xl border border-[#E5DFCF] cursor-pointer">
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                if (!editing.name?.trim()) return;
                setSaving(true);
                try {
                  await onSavePreacher({
                    id: editing.id,
                    name: editing.name.trim(),
                    photoUrl: editing.photoUrl || undefined,
                    biography: (editing.biography || '').trim(),
                    country: editing.country || 'India',
                    city: editing.city || 'Mumbai',
                    languages: languagesText
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                    contactInfo: editing.contactInfo?.trim() || undefined,
                    status: editing.status || 'active',
                  });
                  setEditing(null);
                } finally {
                  setSaving(false);
                }
              }}
              className="h-9 px-4 rounded-xl bg-[#075C43] text-white font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Preacher'}
            </button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[#E5DFCF] p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#5B666B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search scholar name, language..."
            className="w-full h-9 pl-8 pr-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
          />
        </div>
        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
        >
          <option value="all">All Countries</option>
          {WORLDWIDE_COUNTRIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="h-9 px-3 rounded-xl border border-[#E5DFCF] bg-[#FAF8F1] text-xs"
        >
          <option value="all">All Cities</option>
          {uniqueCities.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((pr) => {
          const linkedEvents = events.filter(
            (e) =>
              e.preacherIds?.includes(pr.id) ||
              (e.preacherName && e.preacherName.toLowerCase().includes(pr.name.toLowerCase()))
          );
          return (
            <div key={pr.id} className="bg-white rounded-2xl border border-[#E5DFCF] p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {pr.photoUrl ? (
                      <img src={pr.photoUrl} alt={pr.name} className="w-12 h-12 rounded-full object-cover border border-[#E5DFCF]" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-[#075C43]/10 text-[#075C43] flex items-center justify-center shrink-0">
                        <Mic className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#252525] truncate">{pr.name}</h3>
                      <div className="text-[11px] text-[#5B666B]">
                        {pr.city}, {pr.country}
                      </div>
                    </div>
                  </div>
                  <StatusIndicator
                    label={pr.status === 'active' ? 'Active' : 'Inactive'}
                    tone={pr.status === 'active' ? 'emerald' : 'slate'}
                  />
                </div>
                <p className="text-xs text-[#4E5B61] line-clamp-3 leading-relaxed">{pr.biography}</p>
                <div className="text-[11px] text-[#5B666B]">
                  Languages: <strong className="text-[#252525]">{pr.languages.join(', ')}</strong> ·{' '}
                  <span className="tabular-nums">{linkedEvents.length} associated events</span>
                </div>
              </div>
              <div className="pt-2.5 border-t border-[#F1ECE0] flex items-center justify-between text-xs">
                <span className="text-[#5B666B] truncate">{pr.contactInfo || 'Office Directory'}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditor(pr)}
                    className="h-8 px-2.5 rounded-lg border border-[#E5DFCF] hover:bg-[#FAF8F1] font-semibold cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeletePreacher(pr.id)}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
