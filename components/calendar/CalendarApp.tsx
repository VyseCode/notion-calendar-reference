"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { CalendarDTO, EventDTO, OccurrenceDTO, PublicUser, SettingsDTO, ViewKind } from "@/lib/domain/types";
import { api, ApiClientError } from "@/lib/api-client";
import { Button, IconButton, SkeletonGrid, Toasts, useToasts, Kbd } from "@/components/ui/primitives";
import { CalendarIcon, ChartIcon, ChevronLeftIcon, ChevronRightIcon, FocusIcon, ListIcon, LogoMark, PlusIcon, SearchIcon } from "@/components/icons";
import { addDays, formatRangeTitle, monthGridStart, monthName, startOfDay, weekStartOf } from "@/lib/domain/events/dates";
import { CalendarRail } from "./CalendarRail";
import { WeekGrid } from "./WeekGrid";
import { MonthGrid } from "./MonthGrid";
import { ScheduleList } from "./ScheduleList";
import { DayPanel } from "./DayPanel";
import { FocusPanel } from "./FocusPanel";
import { DigestPanel } from "./DigestPanel";
import { EventEditor, blankDraft, draftFromOccurrence, type EditorDraft } from "./EventEditor";
import { SettingsModal } from "./SettingsModal";
import { SearchPanel } from "./SearchPanel";

type PanelTab = "agenda" | "focus" | "digest";

const VIEW_LABELS: Record<ViewKind, string> = { week: "Week", month: "Month", day: "Day", schedule: "Schedule" };

function rangeFor(view: ViewKind, cursor: Date, weekStartsOn: 0 | 1): { days: Date[]; from: Date; to: Date } {
  if (view === "month") {
    const start = monthGridStart(cursor, weekStartsOn);
    const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
    return { days, from: start, to: addDays(start, 42) };
  }
  if (view === "day") {
    const d = startOfDay(cursor);
    return { days: [d], from: d, to: addDays(d, 1) };
  }
  if (view === "schedule") {
    const start = weekStartOf(cursor, weekStartsOn);
    const days = Array.from({ length: 14 }, (_, i) => addDays(start, i));
    return { days, from: start, to: addDays(start, 14) };
  }
  const start = weekStartOf(cursor, weekStartsOn);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return { days, from: start, to: addDays(start, 7) };
}

export function CalendarApp({ initialUser }: { initialUser: PublicUser }) {
  const router = useRouter();
  const { toasts, push, dismiss } = useToasts();
  const [user, setUser] = useState<PublicUser>(initialUser);
  const [calendars, setCalendars] = useState<CalendarDTO[]>([]);
  const [settings, setSettings] = useState<SettingsDTO>({ weekStartsOn: 1, defaultView: "week", timeFormat: "24h", showWeekends: true });
  const [view, setView] = useState<ViewKind>("week");
  const [cursor, setCursor] = useState<Date>(() => startOfDay(new Date()));
  const [selectedDay, setSelectedDay] = useState<Date>(() => startOfDay(new Date()));
  const [occurrences, setOccurrences] = useState<OccurrenceDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [visibleIds, setVisibleIds] = useState<Set<string>>(new Set());
  const [panelTab, setPanelTab] = useState<PanelTab>("agenda");
  const [panelOpen, setPanelOpen] = useState(true);
  const [railOpen, setRailOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<"create" | "edit">("create");
  const [editorDraft, setEditorDraft] = useState<EditorDraft | null>(null);
  const [editorEventId, setEditorEventId] = useState<string | undefined>(undefined);
  const [refreshTick, setRefreshTick] = useState(0);
  const bootedRef = useRef(false);

  const onError = useCallback((msg: string) => push("error", msg), [push]);
  const onToast = useCallback((msg: string) => push("success", msg), [push]);

  const colorOf = useCallback((id: string) => calendars.find((c) => c.id === id)?.color ?? "#787774", [calendars]);
  const calendarNameOf = useCallback((id: string) => calendars.find((c) => c.id === id)?.name ?? "Calendar", [calendars]);
  const editableIds = useMemo(() => new Set(calendars.filter((c) => c.myRole === "owner" || c.myRole === "editor").map((c) => c.id)), [calendars]);
  const defaultCalendarId = useMemo(() => calendars.find((c) => c.myRole === "owner")?.id ?? calendars[0]?.id ?? "", [calendars]);

  const range = useMemo(() => rangeFor(view, cursor, settings.weekStartsOn), [view, cursor, settings.weekStartsOn]);
  const visibleOccurrences = useMemo(() => occurrences.filter((o) => visibleIds.has(o.calendarId)), [occurrences, visibleIds]);

  /* ---- boot: calendars + settings ---- */
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    let cancelled = false;
    (async () => {
      try {
        const [calData, setData] = await Promise.all([
          api.get<{ calendars: CalendarDTO[] }>("/api/calendars"),
          api.get<{ settings: SettingsDTO }>("/api/settings"),
        ]);
        if (cancelled) return;
        setCalendars(calData.calendars);
        setVisibleIds(new Set(calData.calendars.map((c) => c.id)));
        setSettings(setData.settings);
        setView(setData.settings.defaultView);
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof ApiClientError ? err.message : "Could not load your calendars");
      }
    })();
    return () => { cancelled = true; };
  }, []);

  /* ---- range fetch ---- */
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await api.get<{ events: OccurrenceDTO[] }>(`/api/events?from=${encodeURIComponent(range.from.toISOString())}&to=${encodeURIComponent(range.to.toISOString())}`);
        if (!cancelled) { setOccurrences(data.events); setLoadError(null); }
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof ApiClientError ? err.message : "Could not load events");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [range.from, range.to, refreshTick]);

  const refresh = useCallback(() => setRefreshTick((n) => n + 1), []);

  /* ---- navigation ---- */
  const navigate = useCallback((delta: number) => {
    setCursor((cur) => {
      if (view === "month") return new Date(cur.getFullYear(), cur.getMonth() + delta, 1);
      if (view === "day") return addDays(cur, delta);
      if (view === "schedule") return addDays(cur, delta * 7);
      return addDays(cur, delta * 7);
    });
  }, [view]);

  const goToday = useCallback(() => {
    const t = startOfDay(new Date());
    setCursor(t);
    setSelectedDay(t);
  }, []);

  const selectDay = useCallback((d: Date) => {
    setSelectedDay(d);
    setCursor(d);
    setPanelTab("agenda");
    setPanelOpen(true);
  }, []);

  /* ---- editor ---- */
  const openCreate = useCallback((start: Date, end: Date, allDay = false) => {
    const calId = defaultCalendarId || calendars[0]?.id || "";
    setEditorMode("create");
    setEditorEventId(undefined);
    setEditorDraft(blankDraft(calId, start, end, allDay));
    setEditorOpen(true);
  }, [defaultCalendarId, calendars]);

  const openEdit = useCallback((occ: OccurrenceDTO) => {
    setEditorMode("edit");
    setEditorEventId(occ.id);
    setEditorDraft(draftFromOccurrence(occ));
    setEditorOpen(true);
  }, []);

  const openFromSearch = useCallback((ev: EventDTO) => {
    const occ: OccurrenceDTO = { ...ev, occurrenceStart: ev.start, occurrenceEnd: ev.end, isRecurringInstance: Boolean(ev.recurrence) };
    const d = startOfDay(new Date(ev.start));
    setCursor(d);
    setSelectedDay(d);
    openEdit(occ);
  }, [openEdit]);

  /* ---- calendar mutations ---- */
  const handleCreateCalendar = useCallback(async (name: string, color: string) => {
    try {
      const data = await api.post<{ calendar: CalendarDTO }>("/api/calendars", { name, color, description: "" });
      setCalendars((prev) => [...prev, data.calendar]);
      setVisibleIds((prev) => new Set(prev).add(data.calendar.id));
      push("success", "Calendar created");
    } catch (err) { push("error", err instanceof ApiClientError ? err.message : "Could not create calendar"); throw err; }
  }, [push]);

  const handleRenameCalendar = useCallback(async (id: string, name: string, color: string) => {
    try {
      const data = await api.patch<{ calendar: CalendarDTO }>(`/api/calendars/${id}`, { name, color });
      setCalendars((prev) => prev.map((c) => (c.id === id ? data.calendar : c)));
      push("success", "Calendar updated");
    } catch (err) { push("error", err instanceof ApiClientError ? err.message : "Could not update calendar"); throw err; }
  }, [push]);

  const handleDeleteCalendar = useCallback(async (id: string) => {
    try {
      await api.del(`/api/calendars/${id}`);
      setCalendars((prev) => prev.filter((c) => c.id !== id));
      setVisibleIds((prev) => { const next = new Set(prev); next.delete(id); return next; });
      push("success", "Calendar deleted");
      refresh();
    } catch (err) { push("error", err instanceof ApiClientError ? err.message : "Could not delete calendar"); }
  }, [push, refresh]);

  const handleShareCalendar = useCallback(async (id: string, email: string, role: "viewer" | "editor") => {
    try {
      const data = await api.post<{ calendar: CalendarDTO }>(`/api/calendars/${id}/share`, { email, role });
      setCalendars((prev) => prev.map((c) => (c.id === id ? data.calendar : c)));
      push("success", `Shared with ${email} as ${role}`);
    } catch (err) { push("error", err instanceof ApiClientError ? err.message : "Could not share calendar"); throw err; }
  }, [push]);

  const handleLogout = useCallback(async () => {
    try { await api.post("/api/auth/logout"); } catch { /* still leave */ }
    router.push("/login");
    router.refresh();
  }, [router]);

  /* ---- keyboard shortcuts ---- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable) return;
      if (e.key === "t" || e.key === "T") goToday();
      else if (e.key === "ArrowLeft") navigate(-1);
      else if (e.key === "ArrowRight") navigate(1);
      else if (e.key === "n" || e.key === "N") { const s = new Date(selectedDay); s.setHours(9, 0, 0, 0); const en = new Date(s); en.setHours(10, 0, 0, 0); openCreate(s, en); }
      else if (e.key === "/") { e.preventDefault(); setSearchOpen(true); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [goToday, navigate, openCreate, selectedDay]);

  const title = view === "month" ? `${monthName(cursor)} ${cursor.getFullYear()}` : formatRangeTitle(range.days);

  const rail = (
    <CalendarRail
      user={user}
      calendars={calendars}
      visibleIds={visibleIds}
      cursor={cursor}
      selectedDay={selectedDay}
      weekStartsOn={settings.weekStartsOn}
      onToggleCalendar={(id) => setVisibleIds((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; })}
      onSelectDay={selectDay}
      onNavigateMonth={(d) => setCursor(d)}
      onCreateCalendar={handleCreateCalendar}
      onRenameCalendar={handleRenameCalendar}
      onDeleteCalendar={handleDeleteCalendar}
      onShareCalendar={handleShareCalendar}
      onOpenSettings={() => setSettingsOpen(true)}
      onLogout={() => void handleLogout()}
      onError={onError}
    />
  );

  return (
    <div className="flex h-screen flex-col bg-bg-app text-text-primary">
      {/* Header */}
      <header className="flex h-[52px] shrink-0 items-center gap-2 border-b border-border-subtle px-3">
        <button type="button" className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-bg-hover lg:hidden" onClick={() => setRailOpen(true)} aria-label="Open calendar list">
          <CalendarIcon size={18} />
        </button>
        <div className="hidden items-center gap-2 pr-1 lg:flex" aria-label="Daypage">
          <LogoMark size={22} />
          <span className="text-[15px] font-semibold tracking-tight">Daypage</span>
        </div>
        <div className="mx-1 hidden h-6 w-px bg-border-subtle lg:block" aria-hidden />
        <IconButton label="Previous" onClick={() => navigate(-1)}><ChevronLeftIcon size={17} /></IconButton>
        <IconButton label="Next" onClick={() => navigate(1)}><ChevronRightIcon size={17} /></IconButton>
        <Button size="sm" variant="secondary" onClick={goToday}>Today</Button>
        <h1 className="min-w-0 flex-1 truncate px-1 text-[15px] font-semibold">{title}</h1>

        <div className="hidden items-center gap-1 md:flex" role="tablist" aria-label="Calendar view">
          {(Object.keys(VIEW_LABELS) as ViewKind[]).map((v) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => { setView(v); setSettings((s) => ({ ...s, defaultView: v })); }} className={`rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${view === v ? "bg-bg-active text-text-primary" : "text-text-secondary hover:bg-bg-hover hover:text-text-primary"}`}>
              {VIEW_LABELS[v]}
            </button>
          ))}
        </div>
        <div className="md:hidden">
          <select aria-label="Calendar view" value={view} onChange={(e) => setView(e.target.value as ViewKind)} className="h-8 rounded-md border border-border-strong bg-bg-panel px-2 text-[13px]">
            {(Object.keys(VIEW_LABELS) as ViewKind[]).map((v) => <option key={v} value={v}>{VIEW_LABELS[v]}</option>)}
          </select>
        </div>
        <IconButton label="Search events" onClick={() => setSearchOpen(true)}><SearchIcon size={17} /></IconButton>
        <IconButton label={panelOpen ? "Hide side panel" : "Show side panel"} onClick={() => setPanelOpen((v) => !v)}><ListIcon size={17} /></IconButton>
        <Button size="sm" variant="primary" className="hidden sm:inline-flex" onClick={() => { const s = new Date(selectedDay); s.setHours(9, 0, 0, 0); const e = new Date(s); e.setHours(10, 0, 0, 0); openCreate(s, e); }}>
          <PlusIcon size={14} /> Create
        </Button>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Left rail (desktop) */}
        <aside className="hidden w-[264px] shrink-0 border-r border-border-subtle bg-bg-rail lg:block" aria-label="Calendars">
          {rail}
        </aside>

        {/* Mobile rail drawer */}
        {railOpen ? (
          <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Calendars">
            <div className="absolute inset-0 bg-black/35" onClick={() => setRailOpen(false)} />
            <div className="dp-anim-fade absolute inset-y-0 left-0 w-[280px] border-r border-border-subtle bg-bg-rail shadow-[var(--shadow-pop)]">
              <div className="flex items-center justify-between border-b border-border-subtle px-3 py-2">
                <span className="flex items-center gap-2 text-sm font-semibold"><LogoMark size={18} /> Daypage</span>
                <Button size="sm" variant="ghost" onClick={() => setRailOpen(false)}>Close</Button>
              </div>
              {rail}
            </div>
          </div>
        ) : null}

        {/* Main */}
        <main className="dp-scroll min-w-0 flex-1 overflow-auto" aria-label="Calendar grid">
          {loadError && calendars.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-sm font-medium text-danger">Could not load your calendars</p>
              <p className="max-w-sm text-xs text-text-secondary">{loadError}</p>
              <Button size="sm" onClick={() => window.location.reload()}>Try again</Button>
            </div>
          ) : loading && occurrences.length === 0 ? (
            <SkeletonGrid />
          ) : view === "month" ? (
            <MonthGrid gridStart={range.from} cursor={cursor} occurrences={visibleOccurrences} colorOf={colorOf} timeFormat={settings.timeFormat} onOpen={openEdit} onSelectDay={selectDay} onCreateAt={(s, e) => openCreate(s, e)} />
          ) : view === "schedule" ? (
            <ScheduleList days={range.days} occurrences={visibleOccurrences} colorOf={colorOf} timeFormat={settings.timeFormat} onOpen={openEdit} />
          ) : (
            <WeekGrid days={range.days} occurrences={visibleOccurrences} colorOf={colorOf} timeFormat={settings.timeFormat} onOpen={openEdit} onCreateAt={(s, e) => openCreate(s, e)} onSelectDay={selectDay} />
          )}
        </main>

        {/* Right panel */}
        {panelOpen ? (
          <aside className="hidden w-[320px] shrink-0 flex-col border-l border-border-subtle bg-bg-panel md:flex" aria-label="Day details">
            <div className="flex items-center gap-1 border-b border-border-subtle px-2 py-1.5" role="tablist" aria-label="Side panel">
              <button type="button" role="tab" aria-selected={panelTab === "agenda"} onClick={() => setPanelTab("agenda")} className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${panelTab === "agenda" ? "bg-bg-active text-text-primary" : "text-text-secondary hover:bg-bg-hover"}`}>Agenda</button>
              <button type="button" role="tab" aria-selected={panelTab === "focus"} onClick={() => setPanelTab("focus")} className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium ${panelTab === "focus" ? "bg-bg-active text-text-primary" : "text-text-secondary hover:bg-bg-hover"}`}><FocusIcon size={13} /> Focus</button>
              <button type="button" role="tab" aria-selected={panelTab === "digest"} onClick={() => setPanelTab("digest")} className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium ${panelTab === "digest" ? "bg-bg-active text-text-primary" : "text-text-secondary hover:bg-bg-hover"}`}><ChartIcon size={13} /> Digest</button>
            </div>
            <div className="min-h-0 flex-1">
              {panelTab === "agenda" ? (
                <DayPanel day={selectedDay} occurrences={visibleOccurrences} calendars={calendars} currentUser={user} timeFormat={settings.timeFormat} onOpen={openEdit} onChanged={refresh} onError={onError} onToast={onToast} />
              ) : panelTab === "focus" ? (
                <FocusPanel from={range.from} to={range.to} defaultCalendarId={defaultCalendarId} onCreated={refresh} onError={onError} onToast={onToast} />
              ) : (
                <DigestPanel weekAnchor={cursor} calendarNameOf={calendarNameOf} onError={onError} onToast={onToast} />
              )}
            </div>
            <div className="hidden items-center gap-2 border-t border-border-subtle px-3 py-2 text-[11px] text-text-muted xl:flex">
              <span><Kbd>T</Kbd> today</span><span><Kbd>←</Kbd><Kbd>→</Kbd> navigate</span><span><Kbd>N</Kbd> new</span><span><Kbd>/</Kbd> search</span>
            </div>
          </aside>
        ) : null}
      </div>

      {/* Mobile bottom panel toggle content */}
      {panelOpen ? (
        <div className="border-t border-border-subtle bg-bg-panel md:hidden">
          <div className="flex items-center gap-1 px-2 py-1.5" role="tablist" aria-label="Side panel">
            <button type="button" role="tab" aria-selected={panelTab === "agenda"} onClick={() => setPanelTab("agenda")} className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${panelTab === "agenda" ? "bg-bg-active text-text-primary" : "text-text-secondary"}`}>Agenda</button>
            <button type="button" role="tab" aria-selected={panelTab === "focus"} onClick={() => setPanelTab("focus")} className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${panelTab === "focus" ? "bg-bg-active text-text-primary" : "text-text-secondary"}`}>Focus</button>
            <button type="button" role="tab" aria-selected={panelTab === "digest"} onClick={() => setPanelTab("digest")} className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${panelTab === "digest" ? "bg-bg-active text-text-primary" : "text-text-secondary"}`}>Digest</button>
            <span className="ml-auto pr-1 text-[11px] text-text-muted">{selectedDay.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
          </div>
          <div className="max-h-[38vh] overflow-hidden">
            {panelTab === "agenda" ? (
              <DayPanel day={selectedDay} occurrences={visibleOccurrences} calendars={calendars} currentUser={user} timeFormat={settings.timeFormat} onOpen={openEdit} onChanged={refresh} onError={onError} onToast={onToast} />
            ) : panelTab === "focus" ? (
              <FocusPanel from={range.from} to={range.to} defaultCalendarId={defaultCalendarId} onCreated={refresh} onError={onError} onToast={onToast} />
            ) : (
              <DigestPanel weekAnchor={cursor} calendarNameOf={calendarNameOf} onError={onError} onToast={onToast} />
            )}
          </div>
        </div>
      ) : null}

      {editorDraft ? (
        <EventEditor
          open={editorOpen}
          mode={editorMode}
          draft={editorDraft}
          calendars={calendars}
          canEditCalendars={editableIds}
          eventId={editorEventId}
          onClose={() => setEditorOpen(false)}
          onSaved={(msg) => { push("success", msg); refresh(); }}
          onError={onError}
          onDeleted={refresh}
        />
      ) : null}

      <SettingsModal
        open={settingsOpen}
        user={user}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSaved={(nextSettings, nextUser) => { setSettings(nextSettings); if (nextUser) setUser(nextUser); }}
        onError={onError}
        onToast={onToast}
      />

      <SearchPanel open={searchOpen} calendars={calendars} onClose={() => setSearchOpen(false)} onOpenEvent={openFromSearch} />
      <Toasts toasts={toasts} dismiss={dismiss} />
    </div>
  );
}
