import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Utensils, Save, RotateCcw, Calendar, Pencil, Coffee, Sparkles, Trash2 } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input, Textarea } from '../../components/ui/Field';
import { Tabs } from '../../components/ui/Misc';
import { ErrorState, PageLoader, EmptyState } from '../../components/ui/States';
import { useFetch } from '../../hooks/useFetch';
import api from '../../services/api';
import { fmtDate, todayStr } from '../../utils/format';

const MEALS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function WeeklyEditModal({ target, onClose, onSaved }) {
  const [items, setItems] = useState(target?.items || '');
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (items.trim().length < 3) {
      toast.error('Please enter menu items (min 3 characters)');
      return;
    }
    setSaving(true);
    try {
      await api.put('/mess/menu/weekly', {
        dayOfWeek: target.dayOfWeek,
        mealType: target.mealType,
        items: items.trim(),
      });
      toast.success(`Updated ${target.dayOfWeek} ${target.mealType}`);
      onSaved();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={`Edit Weekly Menu · ${target.dayOfWeek}`}
      description={`Default ${target.mealType} items served every ${target.dayOfWeek}`}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="weekly-edit-form" icon={Save} loading={saving}>Save meal</Button>
        </>
      )}
    >
      <form id="weekly-edit-form" onSubmit={save} className="space-y-4">
        <Textarea
          label={`${target.mealType} items`}
          required
          rows={3}
          value={items}
          onChange={(e) => setItems(e.target.value)}
          placeholder="e.g. Idli, Sambar, Coconut Chutney, Tea/Coffee"
        />
      </form>
    </Modal>
  );
}

export default function MessMenuPage() {
  const [tab, setTab] = useState('today');
  const [date, setDate] = useState(todayStr());
  const todayMenu = useFetch('/mess/menu/today', { date });
  const weeklyMenu = useFetch('/mess/menu/weekly');
  const overrides = useFetch('/mess/menu/overrides', { from: todayStr() });

  const [mealsForm, setMealsForm] = useState({ Breakfast: '', Lunch: '', Snacks: '', Dinner: '' });
  const [reason, setReason] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [editingWeekly, setEditingWeekly] = useState(null);

  useEffect(() => {
    if (!todayMenu.data?.meals) return;
    const next = { Breakfast: '', Lunch: '', Snacks: '', Dinner: '' };
    let existingReason = '';
    todayMenu.data.meals.forEach((m) => {
      next[m.mealType] = m.items && m.items !== 'Not specified' ? m.items : '';
      if (m.isOverride && m.reason && !existingReason) existingReason = m.reason;
    });
    setMealsForm(next);
    setReason(existingReason);
  }, [todayMenu.data]);

  const reloadAll = () => {
    todayMenu.reload();
    weeklyMenu.reload();
    overrides.reload();
  };

  const publishTodayMenu = async (e) => {
    e.preventDefault();
    const meals = MEALS
      .map((mealType) => ({ mealType, items: (mealsForm[mealType] || '').trim() }))
      .filter((m) => m.items.length >= 3);

    if (meals.length === 0) {
      toast.error('Enter at least one meal (min 3 characters)');
      return;
    }

    setPublishing(true);
    try {
      await api.post('/mess/menu/today', {
        date,
        reason: reason.trim() || "Today's Mess Menu",
        meals,
      });
      toast.success(`Published ${meals.length} meal(s) for ${fmtDate(date)} — now visible on Student Dashboard`);
      reloadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPublishing(false);
    }
  };

  const revertOverride = async (overrideId, labelText) => {
    try {
      await api.delete(`/mess/menu/override/${overrideId}`);
      toast.success(`Reverted ${labelText} back to weekly default`);
      reloadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const overrideMap = Object.fromEntries(
    (todayMenu.data?.meals || []).filter((m) => m.isOverride).map((m) => [m.mealType, m]),
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Mess Menu Management"
        subtitle="Publish today's hostel menu for students and manage the weekly master menu"
        breadcrumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Mess Menu' }]}
        actions={tab === 'today' && (
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" aria-hidden />
            <input
              type="date"
              aria-label="Target menu date"
              className="input w-auto py-1.5"
              value={date}
              onChange={(e) => setDate(e.target.value || todayStr())}
            />
          </div>
        )}
      />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'today', label: date === todayStr() ? "Today's Menu (Student View)" : `Menu for ${fmtDate(date)}` },
          { value: 'weekly', label: 'Weekly Master Menu' },
          { value: 'overrides', label: 'Scheduled Special Menus', count: overrides.data?.length },
        ]}
      />

      {tab === 'today' && (
        todayMenu.error ? <ErrorState error={todayMenu.error} onRetry={todayMenu.reload} /> :
        todayMenu.loading && !todayMenu.data ? <PageLoader /> : (
          <form onSubmit={publishTodayMenu} className="space-y-5">
            <Card
              title={`${todayMenu.data?.dayOfWeek || ''} · ${fmtDate(date)}`}
              subtitle="Meals saved here appear immediately in the Today's Mess Menu card on every student's dashboard"
              icon={Utensils}
              actions={(
                <Button type="submit" icon={Save} loading={publishing}>
                  Publish {date === todayStr() ? "Today's Menu" : 'Date Menu'}
                </Button>
              )}
            >
              <div className="mb-4 max-w-md">
                <Input
                  label="Menu headline / special occasion note (optional)"
                  placeholder="e.g. Today's Special Menu / Festival Feast"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {MEALS.map((mealType) => {
                  const ov = overrideMap[mealType];
                  return (
                    <div
                      key={mealType}
                      className="rounded-2xl border border-slate-200/80 bg-white/75 p-4 shadow-2xs"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
                          <Coffee className="h-3.5 w-3.5 text-[#164b9a]" />
                          {mealType}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {ov ? (
                            <>
                              <Badge tone="orange"><Sparkles className="h-3 w-3" /> Published</Badge>
                              <button
                                type="button"
                                onClick={() => revertOverride(ov.overrideId, `${mealType} (${date})`)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                                title="Revert to weekly default"
                              >
                                <RotateCcw className="h-3 w-3" /> Reset
                              </button>
                            </>
                          ) : (
                            <Badge tone="slate">Weekly Default</Badge>
                          )}
                        </div>
                      </div>
                      <Textarea
                        aria-label={`${mealType} items`}
                        rows={3}
                        value={mealsForm[mealType]}
                        onChange={(e) => setMealsForm((prev) => ({ ...prev, [mealType]: e.target.value }))}
                        placeholder={`Enter ${mealType.toLowerCase()} items…`}
                      />
                      {ov?.createdByName && (
                        <p className="mt-1.5 text-[11px] text-slate-500">
                          Last updated by <b>{ov.createdByName}</b>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          </form>
        )
      )}

      {tab === 'weekly' && (
        weeklyMenu.error ? <ErrorState error={weeklyMenu.error} onRetry={weeklyMenu.reload} /> :
        weeklyMenu.loading && !weeklyMenu.data ? <PageLoader /> : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {DAYS.map((day) => {
              const rows = (weeklyMenu.data || []).filter((r) => r.day_of_week === day);
              return (
                <Card key={day} title={day} subtitle="Recurring weekly default" icon={Utensils}>
                  <ul className="divide-y divide-slate-100">
                    {MEALS.map((mealType) => {
                      const row = rows.find((r) => r.meal_type === mealType);
                      return (
                        <li key={mealType} className="flex items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                          <div className="min-w-0">
                            <p className="text-xs font-bold uppercase tracking-wide text-[#164b9a]">{mealType}</p>
                            <p className="mt-0.5 text-xs leading-relaxed text-slate-700">{row?.items || 'Not configured'}</p>
                          </div>
                          <Button
                            size="xs"
                            variant="ghost"
                            icon={Pencil}
                            aria-label={`Edit ${day} ${mealType}`}
                            onClick={() => setEditingWeekly({ dayOfWeek: day, mealType, items: row?.items || '' })}
                          />
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              );
            })}
          </div>
        )
      )}

      {tab === 'overrides' && (
        overrides.error ? <ErrorState error={overrides.error} onRetry={overrides.reload} /> :
        overrides.loading && !overrides.data ? <PageLoader /> : (
          <Card title="Upcoming Custom & Special Date Menus" subtitle="Date-specific menus overriding the weekly schedule">
            {!overrides.data?.length ? (
              <EmptyState icon={Utensils} title="No upcoming custom menus" message="Use the Today's Menu tab to publish a custom menu for today or any future date." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {overrides.data.map((ov) => (
                  <li key={ov.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="indigo">{fmtDate(ov.override_date)}</Badge>
                        <Badge tone="orange">{ov.meal_type}</Badge>
                        {ov.reason && <span className="text-xs font-medium text-amber-700">★ {ov.reason}</span>}
                      </div>
                      <p className="mt-1 text-sm text-slate-800">{ov.items}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">Created by {ov.created_by_name || 'Hostel Admin'}</p>
                    </div>
                    <Button
                      size="xs"
                      variant="ghost"
                      icon={Trash2}
                      onClick={() => revertOverride(ov.id, `${ov.meal_type} on ${fmtDate(ov.override_date)}`)}
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )
      )}

      {editingWeekly && (
        <WeeklyEditModal
          target={editingWeekly}
          onClose={() => setEditingWeekly(null)}
          onSaved={() => { setEditingWeekly(null); reloadAll(); }}
        />
      )}
    </div>
  );
}
