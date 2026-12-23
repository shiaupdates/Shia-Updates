import { useMemo, useState } from 'react';
import { THEME_COLORS } from '../theme/designTokens';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  Search,
  ToggleLeft,
  ToggleRight,
  Trash2,
  AlertTriangle,
  X,
} from 'lucide-react';
import type { CommunityEvent, EventCategory, EventSubcategory } from '../types';
import { BLUEPRINT_LIMITS } from '../types';
import { resolveCategorySubcategories } from '../data/seedData';
import { CategoryIcon } from './CategoryIcon';
import { Icon } from './ui';

interface SubcategoryManagerPanelProps {
  selectedCategory: EventCategory | null;
  events: CommunityEvent[];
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

function buildSubcategoryId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  const suffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  return `sub_${slug || 'item'}_${suffix}`.slice(0, BLUEPRINT_LIMITS.idMax);
}

export function SubcategoryManagerPanel({
  selectedCategory,
  events,
  onSaveSubcategories,
  onRenameSubcategory,
  onDeleteSubcategory,
}: SubcategoryManagerPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [syncRenamedEvents, setSyncRenamedEvents] = useState(true);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [reassignTargetName, setReassignTargetName] = useState('');

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const subcategories = useMemo(
    () => (selectedCategory ? resolveCategorySubcategories(selectedCategory) : []),
    [selectedCategory]
  );

  const eventCountBySubcategory = useMemo(() => {
    const map = new Map<string, number>();
    if (!selectedCategory) return map;
    for (const ev of events) {
      if (ev.categoryId !== selectedCategory.id) continue;
      const key = (ev.subcategory || '').trim().toLowerCase();
      if (!key) continue;
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [events, selectedCategory]);

  const filteredSubcategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return subcategories;
    return subcategories.filter(
      (sub) =>
        sub.name.toLowerCase().includes(q) ||
        (sub.description || '').toLowerCase().includes(q)
    );
  }, [subcategories, searchQuery]);

  if (!selectedCategory) {
    return (
      <div className="bg-surface rounded-2xl border border-accent/40 p-6 text-center text-sm text-text-secondary shadow-sm">
        Select a main category to view and manage its sub-categories.
      </div>
    );
  }

  const activeCount = subcategories.filter((s) => s.isActive).length;
  const isSearchActive = searchQuery.trim().length > 0;

  const getAffectedEventCount = (subName: string): number =>
    eventCountBySubcategory.get(subName.trim().toLowerCase()) || 0;

  const handleAddSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);

    const trimmedName = newName.trim();
    const trimmedDesc = newDesc.trim();
    if (!trimmedName) {
      setErrorMsg('Please enter a sub-category name.');
      return;
    }
    if (trimmedName.length > BLUEPRINT_LIMITS.subcategoryMax) {
      setErrorMsg(`Sub-category name must be ${BLUEPRINT_LIMITS.subcategoryMax} characters or fewer.`);
      return;
    }
    if (subcategories.length >= BLUEPRINT_LIMITS.subcategoryListMax) {
      setErrorMsg(`Maximum ${BLUEPRINT_LIMITS.subcategoryListMax} sub-categories allowed per category.`);
      return;
    }
    const duplicate = subcategories.some(
      (s) => s.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      setErrorMsg(`"${trimmedName}" already exists under ${selectedCategory.name}.`);
      return;
    }

    const nextList: EventSubcategory[] = [
      ...subcategories,
      {
        id: buildSubcategoryId(trimmedName),
        name: trimmedName,
        ...(trimmedDesc ? { description: trimmedDesc.slice(0, BLUEPRINT_LIMITS.subcategoryDescMax) } : {}),
        isActive: true,
        sortOrder: subcategories.length + 1,
      },
    ];

    setBusyKey('add');
    try {
      await onSaveSubcategories(selectedCategory.id, nextList);
      setNewName('');
      setNewDesc('');
      setShowAddForm(false);
      setFeedbackMsg(`Added "${trimmedName}" to ${selectedCategory.name}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add sub-category.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleStartEdit = (sub: EventSubcategory) => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    setConfirmDeleteId(null);
    setEditingId(sub.id);
    setEditName(sub.name);
    setEditDesc(sub.description || '');
    setSyncRenamedEvents(true);
  };

  const handleSaveEdit = async (sub: EventSubcategory) => {
    setErrorMsg(null);
    setFeedbackMsg(null);

    const trimmedName = editName.trim();
    const trimmedDesc = editDesc.trim();
    if (!trimmedName) {
      setErrorMsg('Sub-category name cannot be empty.');
      return;
    }
    if (trimmedName.length > BLUEPRINT_LIMITS.subcategoryMax) {
      setErrorMsg(`Sub-category name must be ${BLUEPRINT_LIMITS.subcategoryMax} characters or fewer.`);
      return;
    }
    const duplicate = subcategories.some(
      (s) => s.id !== sub.id && s.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      setErrorMsg(`Another sub-category named "${trimmedName}" already exists in ${selectedCategory.name}.`);
      return;
    }

    const nextList = subcategories.map((item) =>
      item.id === sub.id
        ? {
            id: item.id,
            name: trimmedName,
            ...(trimmedDesc
              ? { description: trimmedDesc.slice(0, BLUEPRINT_LIMITS.subcategoryDescMax) }
              : {}),
            isActive: item.isActive,
            sortOrder: item.sortOrder,
          }
        : item
    );

    const isRenamed = trimmedName !== sub.name.trim();
    const affectedCount = getAffectedEventCount(sub.name);

    setBusyKey(`edit_${sub.id}`);
    try {
      const updatedEventsCount = await onRenameSubcategory(
        selectedCategory.id,
        nextList,
        sub.name,
        trimmedName,
        Boolean(isRenamed && syncRenamedEvents && affectedCount > 0)
      );
      setEditingId(null);
      if (isRenamed && updatedEventsCount > 0) {
        setFeedbackMsg(
          `Updated "${sub.name}" to "${trimmedName}" and synced ${updatedEventsCount} existing event(s).`
        );
      } else {
        setFeedbackMsg(`Saved changes to "${trimmedName}".`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update sub-category.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleActive = async (sub: EventSubcategory) => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    const nextList = subcategories.map((item) =>
      item.id === sub.id ? { ...item, isActive: !item.isActive } : item
    );
    setBusyKey(`toggle_${sub.id}`);
    try {
      await onSaveSubcategories(selectedCategory.id, nextList);
      setFeedbackMsg(
        `"${sub.name}" is now ${!sub.isActive ? 'Active (visible in Event Creation)' : 'Inactive (hidden from new events)'}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not change sub-category status.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= subcategories.length) return;
    setErrorMsg(null);
    setFeedbackMsg(null);

    const reordered = [...subcategories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    const normalized = reordered.map((item, idx) => ({ ...item, sortOrder: idx + 1 }));

    setBusyKey(`move_${moved.id}`);
    try {
      await onSaveSubcategories(selectedCategory.id, normalized);
      setFeedbackMsg(`Updated sub-category order for ${selectedCategory.name}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not reorder sub-categories.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleStartDelete = (sub: EventSubcategory) => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    setEditingId(null);
    setConfirmDeleteId(sub.id);
    setReassignTargetName('');
  };

  const handleConfirmDelete = async (sub: EventSubcategory) => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    const remaining = subcategories
      .filter((item) => item.id !== sub.id)
      .map((item, idx) => ({ ...item, sortOrder: idx + 1 }));

    setBusyKey(`delete_${sub.id}`);
    try {
      const reassignedCount = await onDeleteSubcategory(
        selectedCategory.id,
        remaining,
        sub.name,
        reassignTargetName || undefined
      );
      setConfirmDeleteId(null);
      setReassignTargetName('');
      if (reassignedCount > 0 && reassignTargetName) {
        setFeedbackMsg(
          `Deleted "${sub.name}" and reassigned ${reassignedCount} event(s) to "${reassignTargetName}".`
        );
      } else {
        setFeedbackMsg(`Deleted sub-category "${sub.name}" from ${selectedCategory.name}.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete sub-category.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="bg-surface rounded-2xl border border-accent/40 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-accent/25 bg-bg/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="w-10 h-10 rounded-xl flex items-center justify-center text-bg border border-accent/30 shrink-0"
            style={{ backgroundColor: selectedCategory.colorHex || THEME_COLORS.emerald }}
          >
            <CategoryIcon iconName={selectedCategory.iconName} className="w-4 h-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-primary">
                {selectedCategory.name} Sub-Categories
              </h2>
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                {activeCount} active / {subcategories.length} total
              </span>
            </div>
            <p className="text-xs text-text-secondary">
              Manage sub-categories shown when creating {selectedCategory.name} events. Inactive items stay hidden for new events while existing events remain intact.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowAddForm((prev) => !prev);
            setErrorMsg(null);
          }}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-primary text-bg hover:bg-primary-hover text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          <Icon icon={Plus} size="sm" />
          <span>{showAddForm ? 'Close Form' : 'Add Sub-Category'}</span>
        </button>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-red-700 hover:text-red-900 cursor-pointer"
              aria-label="Dismiss error"
            >
              <Icon icon={X} size="sm" />
            </button>
          </div>
        )}

        {feedbackMsg && (
          <div className="p-3 rounded-xl bg-primary/10 border border-primary/25 text-primary text-xs font-medium flex items-center justify-between gap-2">
            <span>{feedbackMsg}</span>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="text-primary hover:text-primary-deep cursor-pointer"
              aria-label="Dismiss message"
            >
              <Icon icon={X} size="sm" />
            </button>
          </div>
        )}

        {/* Add Sub-Category Inline Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddSubcategory}
            className="p-4 rounded-xl border border-primary/25 bg-bg space-y-3"
          >
            <div className="text-xs font-semibold uppercase tracking-wide text-primary">
              New Sub-Category for {selectedCategory.name}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-sm font-medium text-text-primary">
                  Sub-Category Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.subcategoryMax}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Shahadat, Isale Sawab, Barsi"
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/45 bg-surface text-base text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium text-text-primary">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.subcategoryDescMax}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Brief note for organizers (optional)"
                  className="w-full min-h-12 px-3 rounded-xl border border-accent/45 bg-surface text-base text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busyKey === 'add'}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-primary text-bg hover:bg-primary-hover text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                <Icon icon={Check} size="sm" />
                <span>{busyKey === 'add' ? 'Saving...' : 'Save Sub-Category'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setNewName('');
                  setNewDesc('');
                  setErrorMsg(null);
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-accent/40 bg-surface text-xs text-text-primary hover:bg-surface-subtle cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Search Sub-Category */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="relative flex-1">
            <Icon icon={Search} size="sm" className="text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search sub-categories in ${selectedCategory.name}...`}
              className="w-full min-h-12 pl-9 pr-8 rounded-xl border border-accent/40 bg-bg text-base sm:text-base text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
            {isSearchActive && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary cursor-pointer"
                aria-label="Clear search"
              >
                <Icon icon={X} size="sm" />
              </button>
            )}
          </div>
          {isSearchActive && (
            <span className="text-xs text-text-secondary shrink-0">
              Clear search to reorder
            </span>
          )}
        </div>

        {/* Sub-Categories List */}
        {subcategories.length === 0 ? (
          <div className="rounded-xl border border-dashed border-accent/45 bg-bg/60 p-6 text-center space-y-2.5">
            <p className="text-sm font-medium text-text-primary">
              No sub-categories configured for {selectedCategory.name} yet.
            </p>
            <p className="text-xs text-text-secondary">
              When a main category has no active sub-categories, users can create events directly under {selectedCategory.name}. Add sub-categories anytime to organize them further.
            </p>
            {!showAddForm && (
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-primary text-bg hover:bg-primary-hover text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Icon icon={Plus} size="sm" />
                <span>Add First Sub-Category</span>
              </button>
            )}
          </div>
        ) : filteredSubcategories.length === 0 ? (
          <div className="rounded-xl border border-accent/30 bg-bg/60 p-6 text-center text-xs text-text-secondary">
            No sub-categories match "{searchQuery.trim()}".
          </div>
        ) : (
          <div className="divide-y divide-accent/20 border border-accent/30 rounded-xl overflow-hidden bg-surface">
            {filteredSubcategories.map((sub, filteredIdx) => {
              const fullIdx = subcategories.findIndex((item) => item.id === sub.id);
              const affectedCount = getAffectedEventCount(sub.name);
              const isEditing = editingId === sub.id;
              const isConfirmingDelete = confirmDeleteId === sub.id;
              const otherSubcategories = subcategories.filter((item) => item.id !== sub.id);
              const isBusy = busyKey !== null;

              return (
                <div key={sub.id} className="p-3.5 sm:p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {/* Left Info */}
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="mt-0.5 px-2 py-0.5 rounded-md bg-bg border border-accent/35 text-xs font-semibold text-text-secondary shrink-0">
                        #{fullIdx >= 0 ? fullIdx + 1 : filteredIdx + 1}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm font-semibold ${
                              sub.isActive ? 'text-text-primary' : 'text-text-secondary line-through'
                            }`}
                          >
                            {sub.name}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              sub.isActive
                                ? 'bg-primary/10 text-primary'
                                : 'bg-surface-subtle text-text-secondary'
                            }`}
                          >
                            {sub.isActive ? 'Active' : 'Inactive'}
                          </span>
                          <span className="text-xs text-text-secondary">
                            {affectedCount} {affectedCount === 1 ? 'event' : 'events'}
                          </span>
                        </div>
                        {sub.description && (
                          <p className="text-xs text-text-secondary break-words">{sub.description}</p>
                        )}
                      </div>
                    </div>

                    {/* Right Action Controls */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isSearchActive || fullIdx <= 0 || isBusy}
                        onClick={() => handleMove(fullIdx, -1)}
                        title={isSearchActive ? 'Clear search to reorder' : 'Move Up'}
                        aria-label={`Move ${sub.name} up`}
                        className="min-h-[34px] min-w-[34px] p-1.5 rounded-lg border border-accent/35 bg-bg text-text-primary hover:bg-surface-subtle disabled:opacity-40 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Icon icon={ArrowUp} size="sm" />
                      </button>
                      <button
                        type="button"
                        disabled={
                          isSearchActive || fullIdx === -1 || fullIdx >= subcategories.length - 1 || isBusy
                        }
                        onClick={() => handleMove(fullIdx, 1)}
                        title={isSearchActive ? 'Clear search to reorder' : 'Move Down'}
                        aria-label={`Move ${sub.name} down`}
                        className="min-h-[34px] min-w-[34px] p-1.5 rounded-lg border border-accent/35 bg-bg text-text-primary hover:bg-surface-subtle disabled:opacity-40 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Icon icon={ArrowDown} size="sm" />
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleActive(sub)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 border cursor-pointer disabled:opacity-50 ${
                          sub.isActive
                            ? 'border-accent/35 bg-bg text-text-secondary hover:bg-surface-subtle'
                            : 'border-primary/30 bg-primary/10 text-primary hover:bg-primary/15'
                        }`}
                        title={sub.isActive ? 'Deactivate sub-category' : 'Activate sub-category'}
                      >
                        {sub.isActive ? (
                          <>
                            <Icon icon={ToggleRight} size="sm" className="text-primary" />
                            <span>Deactivate</span>
                          </>
                        ) : (
                          <>
                            <Icon icon={ToggleLeft} size="sm" />
                            <span>Activate</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStartEdit(sub)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-accent/40 bg-bg text-xs font-medium text-text-primary hover:bg-surface-subtle inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Icon icon={Pencil} size="sm" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStartDelete(sub)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-red-200 bg-red-50/70 text-xs font-medium text-red-700 hover:bg-red-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title={`Delete ${sub.name}`}
                      >
                        <Icon icon={Trash2} size="sm" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>

                  {/* Inline Edit Form */}
                  {isEditing && (
                    <div className="p-3.5 rounded-xl border border-primary/25 bg-bg space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-sm font-medium text-text-primary">
                            Sub-Category Name *
                          </label>
                          <input
                            type="text"
                            maxLength={BLUEPRINT_LIMITS.subcategoryMax}
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full min-h-12 px-3 rounded-xl border border-accent/45 bg-surface text-base text-text-primary focus:outline-none focus:border-primary"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-sm font-medium text-text-primary">
                            Description (Optional)
                          </label>
                          <input
                            type="text"
                            maxLength={BLUEPRINT_LIMITS.subcategoryDescMax}
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                            placeholder="Optional description"
                            className="w-full min-h-12 px-3 rounded-xl border border-accent/45 bg-surface text-base text-text-primary focus:outline-none focus:border-primary"
                          />
                        </div>
                      </div>

                      {editName.trim() !== sub.name.trim() && affectedCount > 0 && (
                        <label className="flex items-start gap-2 text-sm text-text-primary cursor-pointer">
                          <input
                            type="checkbox"
                            checked={syncRenamedEvents}
                            onChange={(e) => setSyncRenamedEvents(e.target.checked)}
                            className="mt-0.5 accent-primary"
                          />
                          <span>
                            Also update {affectedCount} existing event(s) currently using "{sub.name}" so Event Details, Calendar, and Listings reflect the new name.
                          </span>
                        </label>
                      )}

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyKey === `edit_${sub.id}`}
                          onClick={() => handleSaveEdit(sub)}
                          className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-primary text-bg hover:bg-primary-hover text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                        >
                          <Icon icon={Check} size="sm" />
                          <span>{busyKey === `edit_${sub.id}` ? 'Saving...' : 'Save Changes'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl border border-accent/40 bg-surface text-xs text-text-primary hover:bg-surface-subtle cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Delete Confirmation & Reassignment */}
                  {isConfirmingDelete && (
                    <div className="p-3.5 rounded-xl border border-red-200 bg-red-50/60 space-y-3">
                      {affectedCount > 0 ? (
                        <>
                          <div className="flex items-start gap-2 text-xs text-amber-950 bg-amber-50 border border-amber-200 rounded-xl p-3">
                            <Icon icon={AlertTriangle} size="sm" className="text-amber-700 mt-0.5" />
                            <div>
                              <div className="font-semibold">
                                {affectedCount} existing {affectedCount === 1 ? 'event uses' : 'events use'} "{sub.name}".
                              </div>
                              <div className="mt-0.5 text-amber-900">
                                Deleting this sub-category will NOT delete or damage any existing event records. You may optionally reassign those events to another sub-category below before deleting.
                              </div>
                            </div>
                          </div>
                          <div className="space-y-1">
                            <label className="text-sm font-semibold text-text-primary">
                              Existing Events Handling
                            </label>
                            <select
                              value={reassignTargetName}
                              onChange={(e) => setReassignTargetName(e.target.value)}
                              className="w-full min-h-12 px-3 rounded-xl border border-accent/45 bg-surface text-base sm:text-base text-text-primary focus:outline-none focus:border-primary"
                            >
                              <option value="">
                                Keep {affectedCount} existing event(s) unchanged ("{sub.name}")
                              </option>
                              {otherSubcategories.map((target) => (
                                <option key={target.id} value={target.name}>
                                  Reassign {affectedCount} event(s) to: {target.name}
                                  {!target.isActive ? ' (Inactive)' : ''}
                                </option>
                              ))}
                            </select>
                          </div>
                        </>
                      ) : (
                        <p className="text-xs text-red-900 font-medium">
                          Confirm deletion of "{sub.name}" from {selectedCategory.name}? No existing events reference this sub-category.
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busyKey === `delete_${sub.id}`}
                          onClick={() => handleConfirmDelete(sub)}
                          className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-red-700 text-white hover:bg-red-800 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                        >
                          <Icon icon={Trash2} size="sm" />
                          <span>
                            {busyKey === `delete_${sub.id}`
                              ? 'Deleting...'
                              : reassignTargetName
                              ? 'Reassign & Delete'
                              : 'Confirm Delete'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            setReassignTargetName('');
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl border border-accent/40 bg-surface text-xs text-text-primary hover:bg-surface-subtle cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
