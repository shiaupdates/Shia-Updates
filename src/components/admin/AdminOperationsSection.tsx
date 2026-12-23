import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  FileText,
  Globe2,
  History,
  Lock,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import type {
  AdminActivityLogRecord,
  AdminCmsPageRecord,
  AdminManagedPlatformSettings,
  AdminModulePermissionKey,
  AdminNotificationCampaign,
  AdminPanelRole,
  AdminRoleRecord,
  AppSettings,
  CampaignNotificationType,
  CityItem,
  CommunityEvent,
  EventCategory,
  ListingMode,
  RolePermissionMatrixRecord,
  UserProfile,
} from '../../types';
import {
  ALL_ADMIN_MODULES,
  WORLDWIDE_COUNTRIES,
} from '../../data/adminSeedData';
import { UniversalImageUploader } from '../UniversalImageUploader';
import {
  AdminPaginationBar,
  formatAdminTimestamp,
  StatusIndicator,
} from './AdminShared';
import { Icon } from '../ui';

// ============================================================================
// SCREEN 23 & 24: NOTIFICATION CENTRE & CREATE NOTIFICATION
// ============================================================================
export function AdminNotificationsSection({
  campaigns,
  events,
  categories,
  onSendCampaign,
}: {
  campaigns: AdminNotificationCampaign[];
  events: CommunityEvent[];
  categories: EventCategory[];
  onSendCampaign: (input: Omit<AdminNotificationCampaign, 'id' | 'createdAt'>) => Promise<void>;
}) {
  const [creating, setCreating] = useState(false);
  const [type, setType] = useState<CampaignNotificationType>('admin_announcement');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [eventId, setEventId] = useState('');
  const [targetAudience, setTargetAudience] = useState<'all' | 'organizers' | 'men' | 'women'>('all');
  const [targetCountry, setTargetCountry] = useState('All Countries');
  const [targetCategoryId, setTargetCategoryId] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');
  const [sending, setSending] = useState(false);
  const [sentFeedback, setSentFeedback] = useState(false);

  const handleSubmit = async (e: React.FormEvent, mode: 'sent' | 'scheduled' | 'draft') => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    setSending(true);
    try {
      await onSendCampaign({
        type,
        title: title.trim(),
        message: message.trim(),
        ...(imageUrl ? { imageUrl } : {}),
        ...(eventId ? { eventId } : {}),
        targetAudience,
        targetCountry,
        ...(targetCategoryId ? { targetCategoryId } : {}),
        ...(scheduledFor && mode === 'scheduled' ? { scheduledFor } : {}),
        status: mode,
        recipientCount: targetCountry === 'All Countries' ? 4820 : 640,
      });
      setTitle('');
      setMessage('');
      setImageUrl('');
      setEventId('');
      setCreating(false);
      setSentFeedback(true);
      setTimeout(() => setSentFeedback(false), 3500);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text-primary">Notification Centre</h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Broadcast targeted announcements worldwide by country, category, or audience segment.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating((prev) => !prev)}
          className="h-10 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Icon icon={Plus} size="sm" />
          <span>{creating ? 'Close Composer' : 'Create Notification'}</span>
        </button>
      </div>

      {sentFeedback && (
        <div className="p-3 rounded-xl bg-primary/10 border border-primary/30 text-xs font-semibold text-primary inline-flex items-center gap-2">
          <Icon icon={Check} size="sm" />
          <span>Notification saved & published to community feeds.</span>
        </div>
      )}

      {creating && (
        <form
          onSubmit={(e) => void handleSubmit(e, scheduledFor ? 'scheduled' : 'sent')}
          className="bg-white rounded-2xl border border-border p-5 space-y-4 shadow-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-text-primary">Notification Type</span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as CampaignNotificationType)}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
              >
                <option value="admin_announcement">Admin Announcement</option>
                <option value="important_update">Important Platform Update</option>
                <option value="new_event">New Event Highlight</option>
                <option value="expiring_soon">Listing Expiring Reminder</option>
                <option value="payment_success">Payment Confirmation Notice</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-text-primary">Target Audience</span>
              <select
                value={targetAudience}
                onChange={(e) =>
                  setTargetAudience(e.target.value as 'all' | 'organizers' | 'men' | 'women')
                }
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
              >
                <option value="all">All Community Members</option>
                <option value="organizers">Event Organizers Only</option>
                <option value="men">Men Audience</option>
                <option value="women">Women Audience</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-text-primary">Target Country</span>
              <select
                value={targetCountry}
                onChange={(e) => setTargetCountry(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
              >
                <option value="All Countries">All Countries Worldwide</option>
                {WORLDWIDE_COUNTRIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-text-primary">Link Optional Event</span>
              <select
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
              >
                <option value="">None</option>
                {events.slice(0, 30).map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.city})
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-text-primary">Category Filter (Optional)</span>
              <select
                value={targetCategoryId}
                onChange={(e) => setTargetCategoryId(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
          </div>

          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Notification Headline..."
            className="w-full min-h-12 px-3.5 rounded-xl border border-border bg-bg text-base text-text-primary"
          />
          <textarea
            rows={3}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write the community announcement message..."
            className="w-full p-3.5 rounded-xl border border-border bg-bg text-base text-text-primary min-h-12"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <UniversalImageUploader
              preset="adminBanner"
              targetWidth={1200}
              targetHeight={675}
              aspectRatio={16 / 9}
              maxFileSizeMb={10}
              acceptedFormats={['image/png', 'image/jpeg', 'image/webp']}
              outputFormat="image/jpeg"
              compressionQuality={0.85}
              label="Notification Header Graphic (Optional)"
              ctaLabel="Upload Graphic"
              value={imageUrl}
              onChange={(url) => setImageUrl(url)}
              onRemove={() => setImageUrl('')}
            />
            <label className="space-y-1 text-sm">
              <span className="font-semibold text-text-primary">Schedule Send Time (Leave blank to send immediately)</span>
              <input
                type="datetime-local"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
              />
            </label>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-surface-subtle">
            <button
              type="button"
              disabled={sending}
              onClick={(e) => void handleSubmit(e, 'draft')}
              className="h-10 px-4 rounded-xl border border-border text-xs font-semibold text-text-primary cursor-pointer"
            >
              Save Draft
            </button>
            <button
              type="submit"
              disabled={sending}
              className="h-10 px-5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
            >
              <Icon icon={Send} size="sm" />
              <span>{sending ? 'Sending...' : scheduledFor ? 'Schedule Campaign' : 'Send Now'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Campaign History */}
      <div className="bg-white rounded-2xl border border-border divide-y divide-surface-subtle shadow-xs">
        {campaigns.map((camp) => (
          <div key={camp.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-text-secondary">
                <Icon icon={Bell} size="sm" className="text-accent" />
                <span className="uppercase text-primary">{camp.type.replace('_', ' ')}</span>
                <span>· {camp.targetCountry}</span>
                <span>· Audience: {camp.targetAudience}</span>
              </div>
              <div className="font-bold text-sm text-text-primary">{camp.title}</div>
              <p className="text-xs text-text-secondary line-clamp-2">{camp.message}</p>
            </div>
            <div className="flex items-center gap-3 shrink-0 tabular-nums">
              <div className="text-right text-xs">
                <div className="font-semibold text-text-primary">{camp.recipientCount.toLocaleString()} reached</div>
                <div className="text-xs text-text-secondary">{formatAdminTimestamp(camp.createdAt)}</div>
              </div>
              <StatusIndicator
                label={camp.status.toUpperCase()}
                tone={camp.status === 'sent' ? 'emerald' : camp.status === 'scheduled' ? 'gold' : 'neutral'}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// SCREEN 25: CONTENT MANAGEMENT SYSTEM (CMS)
// ============================================================================
export function AdminCmsSection({
  pages,
  currentAdminName,
  onSavePage,
}: {
  pages: AdminCmsPageRecord[];
  currentAdminName: string;
  onSavePage: (page: AdminCmsPageRecord) => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState(pages[0]?.id || 'about');
  const activePage = pages.find((p) => p.id === selectedId) || pages[0];
  const [draftTitle, setDraftTitle] = useState(activePage?.title || '');
  const [draftSummary, setDraftSummary] = useState(activePage?.summary || '');
  const [draftContent, setDraftContent] = useState(activePage?.content || '');
  const [draftPublished, setDraftPublished] = useState(activePage?.isPublished ?? true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSelectPage = (page: AdminCmsPageRecord) => {
    setSelectedId(page.id);
    setDraftTitle(page.title);
    setDraftSummary(page.summary);
    setDraftContent(page.content);
    setDraftPublished(page.isPublished);
    setSavedNotice(false);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-text-primary">Content Management (CMS)</h1>
        <p className="text-xs text-text-secondary mt-0.5">
          Manage policy documents, FAQs, announcements, and homepage discovery copy.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 bg-white rounded-2xl border border-border divide-y divide-surface-subtle overflow-hidden shadow-xs">
          {pages.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPage(p)}
              className={`w-full text-left p-4 transition-colors cursor-pointer ${
                p.id === activePage?.id ? 'bg-primary/8' : 'hover:bg-bg'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-text-primary inline-flex items-center gap-1.5">
                  <Icon icon={FileText} size="sm" className="text-primary" />
                  <span>{p.title}</span>
                </span>
                <StatusIndicator label={p.isPublished ? 'Live' : 'Draft'} tone={p.isPublished ? 'emerald' : 'neutral'} />
              </div>
              <p className="text-xs text-text-secondary mt-1 line-clamp-1">{p.summary}</p>
            </button>
          ))}
        </div>

        {activePage && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await onSavePage({
                  ...activePage,
                  title: draftTitle.trim(),
                  summary: draftSummary.trim(),
                  content: draftContent.trim(),
                  isPublished: draftPublished,
                  updatedBy: currentAdminName,
                  updatedAt: new Date().toISOString(),
                });
                setSavedNotice(true);
              } finally {
                setSaving(false);
              }
            }}
            className="lg:col-span-8 bg-white rounded-2xl border border-border p-5 space-y-4 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2 border-b border-surface-subtle pb-3">
              <div>
                <h2 className="text-base font-bold text-text-primary">{activePage.title}</h2>
                <p className="text-xs text-text-secondary tabular-nums">
                  Last updated {formatAdminTimestamp(activePage.updatedAt)} by {activePage.updatedBy || 'Admin'}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftPublished}
                  onChange={(e) => setDraftPublished(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
                <span>Published Live</span>
              </label>
            </div>

            <label className="block space-y-1 text-sm">
              <span className="font-semibold text-text-primary">Page Title</span>
              <input
                type="text"
                required
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg text-base"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-semibold text-text-primary">Summary</span>
              <input
                type="text"
                required
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg text-base"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-semibold text-text-primary">Page Content</span>
              <textarea
                rows={8}
                required
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                className="w-full p-3.5 rounded-xl border border-border bg-bg text-base leading-relaxed min-h-12"
              />
            </label>

            <div className="flex items-center justify-between pt-2">
              {savedNotice ? (
                <span className="text-xs font-semibold text-primary inline-flex items-center gap-1">
                  <Icon icon={Check} size="sm" /> CMS page published.
                </span>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={saving}
                className="h-10 px-5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold cursor-pointer disabled:opacity-55"
              >
                {saving ? 'Saving...' : 'Save CMS Page'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// SCREEN 26: ADMIN MANAGEMENT & ROLE PERMISSION MATRIX
// ============================================================================
export function AdminRolesSecuritySection({
  users,
  adminRecords,
  rolePermissions,
  isPlatformOwner,
  onUpdateUserRole,
  onSaveRolePermission,
}: {
  users: UserProfile[];
  adminRecords: AdminRoleRecord[];
  rolePermissions: RolePermissionMatrixRecord[];
  isPlatformOwner: boolean;
  onUpdateUserRole: (uid: string, role: UserProfile['role'], isActive: boolean) => Promise<void>;
  onSaveRolePermission: (record: RolePermissionMatrixRecord) => Promise<void>;
}) {
  const [selectedRoleId, setSelectedRoleId] = useState<AdminPanelRole>('organizer');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [savedRoleMsg, setSavedRoleMsg] = useState(false);

  const adminGrantIds = useMemo(() => new Set(adminRecords.map((r) => r.uid)), [adminRecords]);
  const staffUsers = useMemo(
    () =>
      users.filter(
        (u) => u.role === 'owner' || u.role === 'admin' || adminGrantIds.has(u.uid)
      ),
    [users, adminGrantIds]
  );

  const activeMatrix = rolePermissions.find((r) => r.id === selectedRoleId) || rolePermissions[0];

  const handleTogglePermission = async (
    modKey: AdminModulePermissionKey,
    action: 'view' | 'create' | 'edit' | 'delete'
  ) => {
    if (!activeMatrix || !isPlatformOwner) return;
    // Hard safeguard: Event Organizer can NEVER receive financial module grants
    const isFinancialModule =
      modKey === 'payments' || modKey === 'pricing' || modKey === 'reports';
    if (activeMatrix.id === 'organizer' && isFinancialModule) return;

    const currentFlags = activeMatrix.permissions[modKey] || {
      view: false,
      create: false,
      edit: false,
      delete: false,
    };
    const nextMatrix: RolePermissionMatrixRecord = {
      ...activeMatrix,
      permissions: {
        ...activeMatrix.permissions,
        [modKey]: {
          ...currentFlags,
          [action]: !currentFlags[action],
        },
      },
    };
    await onSaveRolePermission(nextMatrix);
    setSavedRoleMsg(true);
    setTimeout(() => setSavedRoleMsg(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text-primary">
            Admin & Role Permission Matrix
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Manage Platform Owners, Super Admins, Admins, and scoped Event Organizer permissions.
          </p>
        </div>
        <div className="px-3 py-1.5 rounded-xl bg-bg border border-border text-xs font-semibold text-primary inline-flex items-center gap-1.5">
          <Icon icon={ShieldCheck} size="sm" />
          <span>{isPlatformOwner ? 'Owner RBAC Authority Active' : 'Read-Only RBAC Inspection'}</span>
        </div>
      </div>

      {/* Authorized Staff Roster */}
      <div className="bg-white rounded-2xl border border-border overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-surface-subtle flex items-center justify-between">
          <h2 className="text-sm font-bold text-text-primary inline-flex items-center gap-2">
            <Icon icon={UserCog} size="sm" className="text-primary" />
            <span>Authorized Admin & Staff Accounts ({staffUsers.length})</span>
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-bg border-b border-border text-xs uppercase tracking-wider text-text-secondary">
              <tr>
                <th className="py-3 px-4 font-semibold">Admin Account</th>
                <th className="py-3 px-4 font-semibold">Country / City</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Access Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-subtle">
              {staffUsers.map((u) => {
                const isOwnerAccount = u.role === 'owner';
                return (
                  <tr key={u.uid} className="hover:bg-bg/65">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-text-primary">{u.displayName}</div>
                      <div className="text-xs text-text-secondary font-mono">
                        {u.email || u.uid}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-text-secondary">
                      {u.city}, {u.country || 'India'}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-primary uppercase">
                      {isOwnerAccount ? 'Platform Owner' : 'Admin'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator
                        label={u.isActive ? 'Active' : 'Suspended'}
                        tone={u.isActive ? 'emerald' : 'red'}
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      {isOwnerAccount || !isPlatformOwner ? (
                        <span className="text-xs text-text-secondary inline-flex items-center gap-1">
                          <Icon icon={Lock} size="sm" /> Protected
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={async () => {
                            setBusyUid(u.uid);
                            try {
                              await onUpdateUserRole(u.uid, 'member', u.isActive);
                            } finally {
                              setBusyUid(null);
                            }
                          }}
                          className="h-8 px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold cursor-pointer"
                        >
                          Revoke Admin
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Permission Matrix */}
      <div className="bg-white rounded-2xl border border-border p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-text-primary">Role & Permission Matrix</h2>
            <p className="text-xs text-text-secondary">
              Financial sections are locked out of Event Organizer roles at both UI and database security layers.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {rolePermissions.map((rp) => (
              <button
                key={rp.id}
                type="button"
                onClick={() => setSelectedRoleId(rp.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                  selectedRoleId === rp.id
                    ? 'bg-primary text-white border-primary'
                    : 'bg-bg text-text-primary border-border'
                }`}
              >
                {rp.label}
              </button>
            ))}
          </div>
        </div>

        {activeMatrix && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-bg border border-border text-xs text-text-secondary flex flex-wrap items-center justify-between gap-2">
              <span>{activeMatrix.description}</span>
              {savedRoleMsg && (
                <span className="text-primary font-semibold inline-flex items-center gap-1">
                  <Icon icon={Check} size="sm" /> Matrix Updated
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-bg border-b border-border text-text-secondary uppercase">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Module</th>
                    <th className="py-2.5 px-3 font-semibold text-center">View</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Create</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Edit</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-subtle">
                  {ALL_ADMIN_MODULES.map((mod) => {
                    const flags = activeMatrix.permissions[mod.key] || {
                      view: false,
                      create: false,
                      edit: false,
                      delete: false,
                    };
                    const financialLocked =
                      Boolean(mod.isFinancial) && activeMatrix.id === 'organizer';
                    return (
                      <tr key={mod.key} className="hover:bg-bg/60">
                        <td className="py-2.5 px-3 font-medium text-text-primary">
                          {mod.label}{' '}
                          {mod.isFinancial && (
                            <span className="ml-1 text-xs font-bold uppercase text-accent-ink">
                              (Financial)
                            </span>
                          )}
                        </td>
                        {(['view', 'create', 'edit', 'delete'] as const).map((act) => (
                          <td key={act} className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              disabled={!isPlatformOwner || financialLocked}
                              checked={financialLocked ? false : flags[act]}
                              onChange={() => void handleTogglePermission(mod.key, act)}
                              className="w-4 h-4 accent-primary disabled:opacity-45 cursor-pointer"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// SCREEN 27: SYSTEM SETTINGS (GENERAL, LANGUAGES, CURRENCY, SECURITY, PROFILE)
// ============================================================================
export function AdminSettingsSection({
  appSettings,
  platformSettings,
  cities,
  currentAdminName,
  currentAdminEmail,
  activeRole,
  onSaveAppSettings,
  onSavePlatformSettings,
}: {
  appSettings: AppSettings | null;
  platformSettings: AdminManagedPlatformSettings;
  cities: CityItem[];
  currentAdminName: string;
  currentAdminEmail: string;
  activeRole: AdminPanelRole;
  onSaveAppSettings: (settings: Omit<AppSettings, 'updatedAt'>) => Promise<void>;
  onSavePlatformSettings: (next: AdminManagedPlatformSettings) => void;
}) {
  const [retentionDays, setRetentionDays] = useState(appSettings?.pastEventRetentionDays ?? 30);
  const [autoArchive, setAutoArchive] = useState(appSettings?.autoArchivePastEvents ?? true);
  const [defaultCity, setDefaultCity] = useState(appSettings?.defaultCity || cities[0]?.name || 'Mumbai');
  const [feeInr, setFeeInr] = useState(appSettings?.eventPublishingFeeInr ?? 199);
  const [taxPercent, setTaxPercent] = useState(appSettings?.taxRatePercent ?? 0);
  const [listingMode, setListingMode] = useState<ListingMode>(
    appSettings?.listingMode === 'paid' ? 'paid' : 'free'
  );
  const [placeholderPriceInr, setPlaceholderPriceInr] = useState(
    appSettings?.paidListingPlaceholderPriceInr ?? appSettings?.eventPublishingFeeInr ?? 199
  );
  const [monthlyPlanPriceInr, setMonthlyPlanPriceInr] = useState(
    appSettings?.paidMonthlyPlanPriceInr ?? 999
  );

  const [extended, setExtended] = useState<AdminManagedPlatformSettings>(platformSettings);
  const [saving, setSaving] = useState(false);
  const [savingListingMode, setSavingListingMode] = useState(false);
  const [savedOk, setSavedOk] = useState(false);

  useEffect(() => {
    if (!appSettings) return;
    setRetentionDays(appSettings.pastEventRetentionDays ?? 30);
    setAutoArchive(appSettings.autoArchivePastEvents ?? true);
    setDefaultCity(appSettings.defaultCity || cities[0]?.name || 'Mumbai');
    setFeeInr(appSettings.eventPublishingFeeInr ?? 199);
    setTaxPercent(appSettings.taxRatePercent ?? 0);
    setListingMode(appSettings.listingMode === 'paid' ? 'paid' : 'free');
    setPlaceholderPriceInr(
      appSettings.paidListingPlaceholderPriceInr ?? appSettings.eventPublishingFeeInr ?? 199
    );
    setMonthlyPlanPriceInr(appSettings.paidMonthlyPlanPriceInr ?? 999);
  }, [appSettings, cities]);

  const buildAppSettingsPayload = (
    nextMode: ListingMode = listingMode,
    nextPlaceholderPrice: number = placeholderPriceInr,
    nextMonthlyPlanPrice: number = monthlyPlanPriceInr
  ): Omit<AppSettings, 'updatedAt'> => ({
    id: appSettings?.id || 'global',
    pastEventRetentionDays: Math.max(7, Math.round(retentionDays)),
    autoArchivePastEvents: autoArchive,
    defaultCity,
    eventPublishingFeeInr: Math.max(1, Math.round(feeInr)),
    taxRatePercent: Math.max(0, Math.min(30, taxPercent)),
    listingMode: nextMode,
    paidListingPlaceholderPriceInr: Math.min(100000, Math.max(0, Math.round(nextPlaceholderPrice || 0))),
    paidMonthlyPlanPriceInr: Math.min(500000, Math.max(0, Math.round(nextMonthlyPlanPrice || 0))),
  });

  const handleToggleListingMode = async (nextMode: ListingMode) => {
    if (nextMode === listingMode || savingListingMode) return;
    setListingMode(nextMode);
    setSavingListingMode(true);
    try {
      await onSaveAppSettings(
        buildAppSettingsPayload(nextMode, placeholderPriceInr, monthlyPlanPriceInr)
      );
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 3000);
    } finally {
      setSavingListingMode(false);
    }
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveAppSettings(buildAppSettingsPayload());
      onSavePlatformSettings(extended);
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSaveAll} className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text-primary">Platform System Settings</h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Configure listing mode, global countries, languages, currencies, notifications, and security policy.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="h-10 px-5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold cursor-pointer disabled:opacity-55"
        >
          {saving ? 'Saving...' : 'Save All Settings'}
        </button>
      </div>

      {savedOk && (
        <div className="p-3 rounded-xl bg-primary/10 border border-primary/30 text-xs font-semibold text-primary inline-flex items-center gap-2">
          <Icon icon={Check} size="sm" />
          <span>System settings synchronized.</span>
        </div>
      )}

      {/* Admin Profile Card */}
      <div className="bg-white rounded-2xl border border-border p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-primary text-white font-bold flex items-center justify-center">
            {currentAdminName.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="font-bold text-sm text-text-primary">{currentAdminName}</div>
            <div className="text-xs text-text-secondary">
              {currentAdminEmail || 'Authenticated Platform Admin'} · Active Role:{' '}
              <strong className="text-primary uppercase">{activeRole.replace('_', ' ')}</strong>
            </div>
          </div>
        </div>
        <StatusIndicator label="Email Verified" tone="emerald" />
      </div>

      {/* Listing Mode Setting */}
      <div className="bg-white rounded-2xl border border-border p-5 space-y-4 shadow-xs text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-primary">Listing Mode</h3>
            <p className="text-xs text-text-secondary mt-0.5">
              Choose whether community event submissions are Free or Paid. Default is Free Listings.
            </p>
          </div>
          <div
            role="group"
            aria-label="Listing Mode"
            className="inline-flex rounded-xl border border-border bg-bg p-1 gap-1"
          >
            <button
              type="button"
              disabled={savingListingMode}
              onClick={() => void handleToggleListingMode('free')}
              className={`h-9 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                listingMode === 'free'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Free Listings
            </button>
            <button
              type="button"
              disabled={savingListingMode}
              onClick={() => void handleToggleListingMode('paid')}
              className={`h-9 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                listingMode === 'paid'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Paid Listings
            </button>
          </div>
        </div>

        {listingMode === 'free' ? (
          <div className="p-3.5 rounded-xl bg-primary/6 border border-primary/20 text-xs text-primary font-medium">
            Free Listings mode is active — users can submit events without any payment (max 3 submissions/day, Pending admin approval).
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-bg border border-border space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1">
                <span className="font-semibold text-text-primary block">Price Per Listing (INR)</span>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={placeholderPriceInr}
                  onChange={(e) =>
                    setPlaceholderPriceInr(Math.max(0, Math.min(100000, Number(e.target.value) || 0)))
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-white tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-text-primary block">Monthly Plan Price (INR)</span>
                <input
                  type="number"
                  min={0}
                  max={500000}
                  value={monthlyPlanPriceInr}
                  onChange={(e) =>
                    setMonthlyPlanPriceInr(Math.max(0, Math.min(500000, Number(e.target.value) || 0)))
                  }
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-white tabular-nums"
                />
              </label>
            </div>
            <div className="text-xs text-text-secondary leading-relaxed">
              Paid Listings mode is saved as a setting only (₹{placeholderPriceInr} per listing · ₹{monthlyPlanPriceInr}/month plan). No live payment gateway is connected, so all listings currently submit and publish completely free; click <strong>Save All Settings</strong> to apply price settings.
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* General & App Config */}
        <div className="bg-white rounded-2xl border border-border p-5 space-y-3 shadow-xs text-xs">
          <h3 className="text-sm font-bold text-primary inline-flex items-center gap-1.5">
            <Icon icon={Settings} size="sm" />
            <span>General & Retention Policy</span>
          </h3>
          <label className="block space-y-1">
            <span className="font-semibold text-text-primary">Platform Brand Name</span>
            <input
              type="text"
              value={extended.platformName}
              onChange={(e) => setExtended({ ...extended, platformName: e.target.value })}
              className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold text-text-primary">Support Email</span>
            <input
              type="email"
              value={extended.supportEmail}
              onChange={(e) => setExtended({ ...extended, supportEmail: e.target.value })}
              className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold text-text-primary">Default Launch City</span>
            <select
              value={defaultCity}
              onChange={(e) => setDefaultCity(e.target.value)}
              className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
            >
              {cities.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-semibold text-text-primary">Past Event Retention (Days)</span>
            <input
              type="number"
              min={7}
              max={3650}
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg tabular-nums"
            />
          </label>
          <label className="flex items-center justify-between pt-1 cursor-pointer">
            <span className="font-semibold text-text-primary">Auto-Archive Finished Events</span>
            <input
              type="checkbox"
              checked={autoArchive}
              onChange={(e) => setAutoArchive(e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
          </label>
        </div>

        {/* Languages, Currency & Gateways */}
        <div className="bg-white rounded-2xl border border-border p-5 space-y-3 shadow-xs text-xs">
          <h3 className="text-sm font-bold text-primary inline-flex items-center gap-1.5">
            <Icon icon={Globe2} size="sm" />
            <span>Languages, Currency & Gateways</span>
          </h3>
          <div className="space-y-1.5">
            <span className="font-semibold text-text-primary block">Supported Languages & Multi-Lingual Slots</span>
            <div className="grid grid-cols-2 gap-2">
              {extended.supportedLanguages.map((l) => (
                <label
                  key={l.code}
                  className="flex items-center justify-between p-2 rounded-lg border border-border bg-bg cursor-pointer"
                >
                  <span className="truncate">{l.label}</span>
                  <input
                    type="checkbox"
                    checked={l.enabled}
                    onChange={() =>
                      setExtended({
                        ...extended,
                        supportedLanguages: extended.supportedLanguages.map((item) =>
                          item.code === l.code ? { ...item, enabled: !item.enabled } : item
                        ),
                      })
                    }
                    className="w-4 h-4 accent-primary"
                  />
                </label>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="font-semibold text-text-primary">Currency</span>
              <select
                value={extended.defaultCurrency}
                onChange={(e) =>
                  setExtended({
                    ...extended,
                    defaultCurrency: e.target.value as AdminManagedPlatformSettings['defaultCurrency'],
                  })
                }
                className="w-full min-h-12 px-2.5 rounded-xl border border-border bg-bg"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="GBP">GBP (£)</option>
                <option value="CAD">CAD (CA$)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-text-primary">Base Fee (INR)</span>
              <input
                type="number"
                min={1}
                value={feeInr}
                onChange={(e) => setFeeInr(Number(e.target.value))}
                className="w-full min-h-12 px-2.5 rounded-xl border border-border bg-bg"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-text-primary">Tax (%)</span>
              <input
                type="number"
                min={0}
                max={30}
                value={taxPercent}
                onChange={(e) => setTaxPercent(Number(e.target.value))}
                className="w-full min-h-12 px-2.5 rounded-xl border border-border bg-bg"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <label className="flex items-center justify-between p-2 rounded-lg border border-border bg-bg cursor-pointer">
              <span>Verified Email Admin Lock</span>
              <input
                type="checkbox"
                checked={extended.requireVerifiedEmailForAdmins}
                onChange={(e) =>
                  setExtended({
                    ...extended,
                    requireVerifiedEmailForAdmins: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-primary"
              />
            </label>
            <label className="flex items-center justify-between p-2 rounded-lg border border-border bg-bg cursor-pointer">
              <span>Push Notifications</span>
              <input
                type="checkbox"
                checked={extended.pushNotificationsEnabled}
                onChange={(e) =>
                  setExtended({ ...extended, pushNotificationsEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-primary"
              />
            </label>
          </div>
        </div>
      </div>
    </form>
  );
}

// ============================================================================
// SCREEN 28: IMMUTABLE ACTIVITY LOGS & SECURITY AUDIT TRAIL
// ============================================================================
export function AdminActivityLogsSection({
  logs,
}: {
  logs: AdminActivityLogRecord[];
}) {
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (moduleFilter !== 'all' && l.module !== moduleFilter) return false;
      if (q) {
        const hay = `${l.adminName} ${l.action} ${l.targetLabel || ''} ${l.details} ${l.ipAddress}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, search, moduleFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-text-primary">
          Activity Logs & Security Audit Trail
        </h1>
        <p className="text-xs text-text-secondary mt-0.5">
          Immutable log of administrative sign-ins, permission changes, refunds, event edits, and pricing updates.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-border p-4 flex flex-wrap gap-3 items-center shadow-xs">
        <div className="relative flex-1 min-w-[220px]">
          <Icon icon={Search} size="sm" className="text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search admin name, action, IP address, or target..."
            className="w-full min-h-12 pl-9 pr-3 rounded-xl border border-border bg-bg text-base"
          />
        </div>
        <select
          value={moduleFilter}
          onChange={(e) => {
            setModuleFilter(e.target.value);
            setPage(1);
          }}
          className="min-h-12 px-3 rounded-xl border border-border bg-bg text-base font-medium text-text-primary"
        >
          <option value="all">All Modules</option>
          <option value="auth">Authentication</option>
          <option value="events">Events</option>
          <option value="pricing">Pricing</option>
          <option value="payments">Payments & Refunds</option>
          <option value="users">Users & Roles</option>
          <option value="cms">CMS</option>
          <option value="settings">Settings</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-border overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left tabular-nums">
            <thead className="bg-bg border-b border-border text-xs uppercase tracking-wider text-text-secondary">
              <tr>
                <th className="py-3 px-4 font-semibold">Admin & Role</th>
                <th className="py-3 px-4 font-semibold">Action & Target</th>
                <th className="py-3 px-4 font-semibold">Module</th>
                <th className="py-3 px-4 font-semibold">IP Address</th>
                <th className="py-3 px-4 font-semibold text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-subtle">
              {pageItems.map((log) => (
                <tr key={log.id} className="hover:bg-bg/65 align-top">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-xs text-text-primary">{log.adminName}</div>
                    <div className="text-xs text-primary uppercase font-medium">
                      {log.adminRole}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-xs text-text-primary inline-flex items-center gap-1.5">
                      <Icon icon={History} size="sm" className="text-accent" />
                      <span>{log.action}</span>
                    </div>
                    {log.targetLabel && (
                      <div className="text-xs font-medium text-primary">
                        Target: {log.targetLabel}
                      </div>
                    )}
                    <p className="text-xs text-text-secondary mt-0.5">{log.details}</p>
                  </td>
                  <td className="py-3 px-4 text-xs uppercase text-text-secondary">{log.module}</td>
                  <td className="py-3 px-4 text-xs font-mono text-text-secondary">{log.ipAddress}</td>
                  <td className="py-3 px-4 text-xs text-right text-text-secondary">
                    {formatAdminTimestamp(log.createdAt)}
                  </td>
                </tr>
              ))}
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
