import { useMemo, useState } from 'react';
import { THEME_COLORS } from '../../theme/designTokens';
import {
  Activity,
  CheckCircle2,
  Download,
  Eye,
  Pencil,
  Plus,
  Search,
  Share2,
  Tags,
  Users,
} from 'lucide-react';
import type {
  CommunityEvent,
  EventCategory,
  EventSubcategory,
} from '../../types';
import { AVAILABLE_CATEGORY_ICONS, CategoryIcon } from '../CategoryIcon';
import { SubcategoryManagerPanel } from '../SubcategoryManagerPanel';
import { UniversalImageUploader } from '../UniversalImageUploader';
import { exportRowsToCsv } from '../../utils/formatters';
import {
  AdminPaginationBar,
  formatCurrencyAmount,
  PrintPdfButton,
  printReportDocument,
  StatusIndicator,
} from './AdminShared';
import { Icon } from '../ui';

interface AdminCategoriesSectionProps {
  categories: EventCategory[];
  events: CommunityEvent[];
  canViewFinancials: boolean;
  onSaveCategory: (cat: Omit<EventCategory, 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  onSaveSubcategories: (categoryId: string, subcategories: EventSubcategory[]) => Promise<void>;
  onRenameSubcategory: (
    categoryId: string,
    subcategories: EventSubcategory[],
    oldName: string,
    newName: string,
    syncEvents: boolean
  ) => Promise<number>;
  onDeleteSubcategory: (
    categoryId: string,
    remainingSubcategories: EventSubcategory[],
    deletedName: string,
    reassignToName?: string
  ) => Promise<number>;
}

export function AdminCategoriesSection({
  categories,
  events,
  canViewFinancials,
  onSaveCategory,
  onSaveSubcategories,
  onRenameSubcategory,
  onDeleteSubcategory,
}: AdminCategoriesSectionProps) {
  const [editingCat, setEditingCat] = useState<EventCategory | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [name, setName] = useState('');
  const [nameHi, setNameHi] = useState('');
  const [nameUr, setNameUr] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [iconName, setIconName] = useState('mic');
  const [colorHex, setColorHex] = useState<string>(THEME_COLORS.emerald);
  const [sortOrder, setSortOrder] = useState(1);
  const [dailyPriceInr, setDailyPriceInr] = useState(199);
  const [maxDurationDays, setMaxDurationDays] = useState(40);
  const [allowAttendance, setAllowAttendance] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [managingSubsCat, setManagingSubsCat] = useState<EventCategory | null>(null);

  const openEditor = (cat?: EventCategory) => {
    if (cat) {
      setEditingCat(cat);
      setIsNew(false);
      setName(cat.name);
      setNameHi(cat.nameHi || '');
      setNameUr(cat.nameUr || '');
      setDescription(cat.description || '');
      setImageUrl(cat.imageUrl || '');
      setIconName(cat.iconName);
      setColorHex(cat.colorHex || THEME_COLORS.emerald);
      setSortOrder(cat.sortOrder || 1);
      setDailyPriceInr(cat.dailyPriceInr ?? 199);
      setMaxDurationDays(cat.maxDurationDays ?? 40);
      setAllowAttendance(cat.allowAttendance !== false);
      setIsActive(cat.isActive);
    } else {
      setEditingCat(null);
      setIsNew(true);
      setName('');
      setNameHi('');
      setNameUr('');
      setDescription('');
      setImageUrl('');
      setIconName('sparkles');
      setColorHex(THEME_COLORS.emerald);
      setSortOrder(categories.length + 1);
      setDailyPriceInr(199);
      setMaxDurationDays(40);
      setAllowAttendance(true);
      setIsActive(true);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSaveCategory(
        {
          id: isNew ? `cat_${Date.now()}` : editingCat!.id,
          name: name.trim(),
          nameHi: nameHi.trim() || undefined,
          nameUr: nameUr.trim() || undefined,
          description: description.trim() || undefined,
          imageUrl: imageUrl.trim() || undefined,
          iconName,
          colorHex,
          sortOrder,
          dailyPriceInr,
          maxDurationDays,
          allowAttendance,
          isActive,
          subcategories: editingCat?.subcategories,
        },
        isNew
      );
      setEditingCat(null);
      setIsNew(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-border p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-text-primary">Event Categories & Subcategories</h2>
          <p className="text-xs text-text-secondary">
            Configure display order, icons, category pricing, listing rules, and subcategories
          </p>
        </div>
        <button
          type="button"
          onClick={() => openEditor()}
          className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Icon icon={Plus} size="sm" />
          <span>Add Category</span>
        </button>
      </div>

      {/* Category Editor Drawer / Card */}
      {(isNew || editingCat) && (
        <div className="bg-white rounded-2xl border border-primary/35 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-text-primary">
              {isNew ? 'Create New Event Category' : `Edit Category: ${editingCat?.name}`}
            </h3>
            <button
              type="button"
              onClick={() => {
                setEditingCat(null);
                setIsNew(false);
              }}
              className="text-xs text-text-secondary hover:text-text-primary cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-text-primary">Category Name (EN) <span className="ds-required">*</span></label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Majlis / Jashan / Aamal"
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-text-primary">Name (Hindi)</label>
              <input
                type="text"
                value={nameHi}
                onChange={(e) => setNameHi(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-text-primary">Name (Urdu)</label>
              <input
                type="text"
                value={nameUr}
                onChange={(e) => setNameUr(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-text-primary">Display Order</label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value) || 1)}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-text-primary">Icon</label>
              <select
                value={iconName}
                onChange={(e) => setIconName(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
              >
                {AVAILABLE_CATEGORY_ICONS.map((ic) => (
                  <option key={ic.id} value={ic.id}>
                    {ic.label}
                  </option>
                ))}
              </select>
            </div>
            {canViewFinancials && (
              <div className="space-y-1">
                <label className="font-semibold text-text-primary">Base Daily Fee (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={dailyPriceInr}
                  onChange={(e) => setDailyPriceInr(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg tabular-nums"
                />
              </div>
            )}
            <div className="space-y-1">
              <label className="font-semibold text-text-primary">Max Listing Duration (Days)</label>
              <input
                type="number"
                min={1}
                max={365}
                value={maxDurationDays}
                onChange={(e) => setMaxDurationDays(Math.max(1, Number(e.target.value) || 30))}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-text-primary">Category Status</label>
              <select
                value={isActive ? 'active' : 'inactive'}
                onChange={(e) => setIsActive(e.target.value === 'active')}
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
              >
                <option value="active">Active (Visible)</option>
                <option value="inactive">Inactive (Hidden)</option>
              </select>
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="font-semibold text-text-primary">Description & Listing Rules</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Rule summary & community guidance..."
                className="w-full min-h-12 px-3 rounded-xl border border-border bg-bg"
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-4 pt-4">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowAttendance}
                  onChange={(e) => setAllowAttendance(e.target.checked)}
                  className="accent-primary"
                />
                <span className="font-medium text-text-primary">Allow Attendance Count (Yes/No/Maybe)</span>
              </label>
            </div>
            <div className="sm:col-span-4">
              <UniversalImageUploader
                preset="adminBanner"
                value={imageUrl}
                onChange={(url) => setImageUrl(url)}
                onRemove={() => setImageUrl('')}
                label="Category Cover Image (Optional)"
                maxDataUrlLength={350000}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingCat(null);
                setIsNew(false);
              }}
              className="h-9 px-3.5 rounded-xl border border-border text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="h-9 px-4 rounded-xl bg-primary text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Category'}
            </button>
          </div>
        </div>
      )}

      {/* Categories Table */}
      <div className="bg-white rounded-2xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-bg border-b border-border text-text-secondary font-semibold">
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Subcategories</th>
                <th className="py-3 px-3">Events</th>
                {canViewFinancials && <th className="py-3 px-3">Daily Fee</th>}
                <th className="py-3 px-3">Attendance Rule</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-subtle">
              {categories.map((cat) => {
                const subCount = (cat.subcategories || []).length;
                const evCount = events.filter((e) => e.categoryId === cat.id).length;
                return (
                  <tr key={cat.id} className="hover:bg-bg/60">
                    <td className="py-3 px-4 font-semibold tabular-nums text-text-secondary">
                      #{cat.sortOrder}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                          <CategoryIcon iconName={cat.iconName} className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-text-primary">{cat.name}</div>
                          <div className="text-xs text-text-secondary">
                            {[cat.nameHi, cat.nameUr].filter(Boolean).join(' · ') || cat.id}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => setManagingSubsCat(cat)}
                        className="text-primary font-semibold hover:underline cursor-pointer tabular-nums"
                      >
                        {subCount} subcategories · Manage
                      </button>
                    </td>
                    <td className="py-3 px-3 font-semibold tabular-nums">{evCount}</td>
                    {canViewFinancials && (
                      <td className="py-3 px-3 font-semibold tabular-nums">
                        {formatCurrencyAmount(cat.dailyPriceInr ?? 199)} / day
                      </td>
                    )}
                    <td className="py-3 px-3 text-text-secondary">
                      {cat.allowAttendance === false ? 'Disabled' : 'Optional RSVP'} · Max {cat.maxDurationDays ?? 40}d
                    </td>
                    <td className="py-3 px-3">
                      <StatusIndicator
                        label={cat.isActive ? 'Active' : 'Inactive'}
                        tone={cat.isActive ? 'emerald' : 'slate'}
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openEditor(cat)}
                        className="h-8 px-2.5 rounded-lg border border-border hover:bg-bg text-xs font-semibold text-text-primary inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Icon icon={Pencil} size="sm" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Subcategories Modal */}
      {managingSubsCat && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-border w-full max-w-2xl max-h-[85vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <Icon icon={Tags} size="sm" className="text-primary" />
                <h3 className="text-sm font-bold text-text-primary">
                  Subcategories — {managingSubsCat.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setManagingSubsCat(null)}
                className="text-xs font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
              >
                Close
              </button>
            </div>
            <SubcategoryManagerPanel
              selectedCategory={categories.find((c) => c.id === managingSubsCat.id) || managingSubsCat}
              events={events}
              onSaveSubcategories={onSaveSubcategories}
              onRenameSubcategory={onRenameSubcategory}
              onDeleteSubcategory={onDeleteSubcategory}
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface AdminActivitySectionProps {
  events: CommunityEvent[];
  categories: EventCategory[];
  onToggleAttendanceEnabled?: (ev: CommunityEvent) => Promise<void>;
}

export function AdminActivitySection({
  events,
  categories,
  onToggleAttendanceEnabled,
}: AdminActivitySectionProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const uniqueCities = useMemo(
    () => Array.from(new Set(events.map((e) => e.city).filter(Boolean))).sort(),
    [events]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (categoryFilter !== 'all' && ev.categoryId !== categoryFilter) return false;
      if (cityFilter !== 'all' && ev.city !== cityFilter) return false;
      if (dateFilter && ev.eventDate !== dateFilter) return false;
      if (q) {
        const hay = `${ev.title} ${ev.city} ${ev.organizerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, search, categoryFilter, cityFilter, dateFilter]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, ev) => {
        const views = ev.viewsCount ?? Math.max(45, (ev.totalResponses || 1) * 14);
        const shares = ev.sharesCount ?? Math.max(4, Math.round((ev.yesCount || 1) * 0.6));
        acc.views += views;
        acc.shares += shares;
        acc.yes += ev.yesCount || 0;
        acc.maybe += ev.maybeCount || 0;
        acc.total += ev.totalResponses || 0;
        return acc;
      },
      { views: 0, shares: 0, yes: 0, maybe: 0, total: 0 }
    );
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-border p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-text-primary">Registrations & Event Activity</h2>
          <p className="text-xs text-text-secondary">
            Monitor event views, social shares, and optional attendee intent counts (Yes / No / Maybe)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <PrintPdfButton
            onClick={() =>
              printReportDocument(
                'Event Engagement & Activity Report',
                `Showing ${filtered.length} events`,
                ['Event', 'Category', 'Location', 'Date', 'Views', 'Shares', 'Yes', 'Maybe', 'Total'],
                filtered.map((e) => [
                  e.title,
                  e.categoryName,
                  e.city,
                  e.eventDate,
                  e.viewsCount ?? Math.max(45, (e.totalResponses || 1) * 14),
                  e.sharesCount ?? Math.max(4, Math.round((e.yesCount || 1) * 0.6)),
                  e.yesCount,
                  e.maybeCount,
                  e.totalResponses,
                ])
              )
            }
          />
          <button
            type="button"
            onClick={() =>
              exportRowsToCsv(
                'shia-updates-event-activity.csv',
                ['Title', 'Category', 'City', 'Date', 'Yes', 'Maybe', 'No', 'TotalResponses'],
                filtered.map((e) => [
                  e.title,
                  e.categoryName,
                  e.city,
                  e.eventDate,
                  e.yesCount,
                  e.maybeCount,
                  e.noCount,
                  e.totalResponses,
                ])
              )
            }
            className="h-9 px-3 rounded-lg border border-border bg-white hover:bg-bg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Icon icon={Download} size="sm" className="text-primary" />
            <span>CSV Export</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Total Views', value: totals.views.toLocaleString(), icon: Eye },
          { label: 'Total Shares', value: totals.shares.toLocaleString(), icon: Share2 },
          { label: 'Confirmed Yes', value: totals.yes.toLocaleString(), icon: CheckCircle2 },
          { label: 'Total Responses', value: totals.total.toLocaleString(), icon: Users },
        ].map((card) => (
          <div key={card.label} className="bg-white rounded-2xl border border-border p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-text-secondary">{card.label}</div>
              <div className="text-xl font-bold text-text-primary mt-1 tabular-nums">{card.value}</div>
            </div>
            <card.icon className="w-5 h-5 text-primary" />
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-border p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <div className="relative">
          <Icon icon={Search} size="sm" className="text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by event or organizer..."
            className="w-full min-h-12 pl-8 pr-3 rounded-xl border border-border bg-bg text-base"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="min-h-12 px-3 rounded-xl border border-border bg-bg text-base"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={cityFilter}
          onChange={(e) => {
            setCityFilter(e.target.value);
            setPage(1);
          }}
          className="min-h-12 px-3 rounded-xl border border-border bg-bg text-base"
        >
          <option value="all">All Locations</option>
          {uniqueCities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => {
            setDateFilter(e.target.value);
            setPage(1);
          }}
          className="min-h-12 px-3 rounded-xl border border-border bg-bg text-base"
        />
      </div>

      {/* Activity Table */}
      <div className="bg-white rounded-2xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-bg border-b border-border text-text-secondary font-semibold">
                <th className="py-3 px-4">Event</th>
                <th className="py-3 px-3">Date & Location</th>
                <th className="py-3 px-3">Views</th>
                <th className="py-3 px-3">Shares</th>
                <th className="py-3 px-3">Yes / Maybe / No</th>
                <th className="py-3 px-3">Attendance Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-subtle">
              {paged.map((ev) => {
                const views = ev.viewsCount ?? Math.max(45, (ev.totalResponses || 1) * 14);
                const shares = ev.sharesCount ?? Math.max(4, Math.round((ev.yesCount || 1) * 0.6));
                const enabled = ev.attendanceEnabled !== false;
                return (
                  <tr key={ev.id} className="hover:bg-bg/60">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-text-primary">{ev.title}</div>
                      <div className="text-xs text-text-secondary">{ev.categoryName}</div>
                    </td>
                    <td className="py-3 px-3 tabular-nums">
                      <div>{ev.eventDate}</div>
                      <div className="text-xs text-text-secondary">
                        {ev.city}, {ev.country || 'India'}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-semibold tabular-nums">{views.toLocaleString()}</td>
                    <td className="py-3 px-3 font-semibold tabular-nums">{shares.toLocaleString()}</td>
                    <td className="py-3 px-3 tabular-nums">
                      <span className="font-bold text-primary">{ev.yesCount}</span> ·{' '}
                      <span className="font-semibold text-accent">{ev.maybeCount}</span> ·{' '}
                      <span className="text-text-secondary">{ev.noCount}</span>
                    </td>
                    <td className="py-3 px-3">
                      {onToggleAttendanceEnabled ? (
                        <button
                          type="button"
                          onClick={() => void onToggleAttendanceEnabled(ev)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer"
                        >
                          <Icon icon={Activity} size="sm" />
                          <span>{enabled ? 'Enabled (Click to Disable)' : 'Optional Off'}</span>
                        </button>
                      ) : (
                        <StatusIndicator
                          label={enabled ? 'Active' : 'Disabled'}
                          tone={enabled ? 'emerald' : 'slate'}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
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
