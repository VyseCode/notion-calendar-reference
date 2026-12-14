"use client";

import { useState } from "react";
import type { CalendarDTO, PublicUser } from "@/lib/domain/types";
import { Avatar, Button, Field, IconButton, Input, Menu, MenuItem, Modal, Select } from "@/components/ui/primitives";
import { CheckIcon, ChevronDownIcon, DotsIcon, GearIcon, LogoutIcon, PlusIcon, UsersIcon } from "@/components/icons";
import { CALENDAR_COLORS } from "@/lib/domain/calendars/colors";
import { MiniMonth } from "./MiniMonth";

interface Props {
  user: PublicUser;
  calendars: CalendarDTO[];
  visibleIds: Set<string>;
  cursor: Date;
  selectedDay: Date;
  weekStartsOn: 0 | 1;
  onToggleCalendar: (id: string) => void;
  onSelectDay: (d: Date) => void;
  onNavigateMonth: (d: Date) => void;
  onCreateCalendar: (name: string, color: string) => Promise<void>;
  onRenameCalendar: (id: string, name: string, color: string) => Promise<void>;
  onDeleteCalendar: (id: string) => Promise<void>;
  onShareCalendar: (id: string, email: string, role: "viewer" | "editor") => Promise<void>;
  onOpenSettings: () => void;
  onLogout: () => void;
  onError: (msg: string) => void;
}

export function CalendarRail(props: Props) {
  const { user, calendars, visibleIds, cursor, selectedDay, weekStartsOn } = props;
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<string>(CALENDAR_COLORS[0]);
  const [creating, setCreating] = useState(false);

  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<CalendarDTO | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState<string>(CALENDAR_COLORS[0]);
  const [savingEdit, setSavingEdit] = useState(false);

  const [shareTarget, setShareTarget] = useState<CalendarDTO | null>(null);
  const [shareEmail, setShareEmail] = useState("");
  const [shareRole, setShareRole] = useState<"viewer" | "editor">("viewer");
  const [sharing, setSharing] = useState(false);

  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const submitCreate = async () => {
    if (!newName.trim()) { props.onError("Calendar name is required"); return; }
    setCreating(true);
    try {
      await props.onCreateCalendar(newName.trim(), newColor);
      setNewName("");
      setCreateOpen(false);
    } catch { /* surfaced by parent */ } finally { setCreating(false); }
  };

  const submitEdit = async () => {
    if (!editTarget || !editName.trim()) { props.onError("Calendar name is required"); return; }
    setSavingEdit(true);
    try {
      await props.onRenameCalendar(editTarget.id, editName.trim(), editColor);
      setEditTarget(null);
    } catch { /* surfaced */ } finally { setSavingEdit(false); }
  };

  const submitShare = async () => {
    if (!shareTarget || !shareEmail.trim()) { props.onError("Enter an email to share with"); return; }
    setSharing(true);
    try {
      await props.onShareCalendar(shareTarget.id, shareEmail.trim(), shareRole);
      setShareEmail("");
      setShareTarget(null);
    } catch { /* surfaced */ } finally { setSharing(false); }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="dp-scroll flex-1 overflow-y-auto">
        <MiniMonth cursor={cursor} selected={selectedDay} weekStartsOn={weekStartsOn} onSelect={props.onSelectDay} onNavigate={props.onNavigateMonth} />

        <div className="px-3 pb-2 pt-1">
          <div className="flex items-center justify-between px-1 py-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">My calendars</span>
            <IconButton label="Create calendar" onClick={() => setCreateOpen(true)}><PlusIcon size={14} /></IconButton>
          </div>
          <ul className="flex flex-col" aria-label="Calendars">
            {calendars.map((cal) => {
              const visible = visibleIds.has(cal.id);
              const menuOpen = menuFor === cal.id;
              return (
                <li key={cal.id} className="group relative flex items-center gap-2 rounded-md px-2 py-[5px] transition-colors hover:bg-bg-hover">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={visible}
                    aria-label={`${cal.name} calendar visibility`}
                    onClick={() => props.onToggleCalendar(cal.id)}
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] text-white transition-opacity"
                    style={{ background: visible ? cal.color : "transparent", border: visible ? `1px solid ${cal.color}` : "1.5px solid var(--border-strong)", opacity: visible ? 1 : 0.7 }}
                  >
                    {visible ? <CheckIcon size={11} strokeWidth={3} /> : null}
                  </button>
                  <span className={`min-w-0 flex-1 truncate text-[13px] ${visible ? "text-text-primary" : "text-text-muted"}`}>{cal.name}</span>
                  {cal.myRole !== "owner" ? <span className="shrink-0 text-[10px] font-medium uppercase text-text-muted">{cal.myRole}</span> : null}
                  <span className="relative shrink-0">
                    <IconButton label={`Calendar options for ${cal.name}`} aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuFor(menuOpen ? null : cal.id)} className="h-6 w-6 opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100">
                      <DotsIcon size={15} />
                    </IconButton>
                    <Menu open={menuOpen} onClose={() => setMenuFor(null)} align="right">
                      {cal.myRole === "owner" || cal.myRole === "editor" ? (
                        <MenuItem onClick={() => { setMenuFor(null); setEditTarget(cal); setEditName(cal.name); setEditColor(cal.color); }}>
                          Edit calendar
                        </MenuItem>
                      ) : null}
                      {cal.myRole === "owner" ? (
                        <>
                          <MenuItem onClick={() => { setMenuFor(null); setShareTarget(cal); setShareEmail(""); setShareRole("viewer"); }}>
                            <UsersIcon size={14} /> Share calendar…
                          </MenuItem>
                          <MenuItem danger onClick={() => { setMenuFor(null); void props.onDeleteCalendar(cal.id); }}>
                            Delete calendar
                          </MenuItem>
                        </>
                      ) : null}
                      {cal.myRole === "viewer" ? <MenuItem disabled>View-only calendar</MenuItem> : null}
                    </Menu>
                  </span>
                </li>
              );
            })}
            {calendars.length === 0 ? (
              <li className="px-2 py-3 text-xs text-text-muted">No calendars yet. Create one to get started.</li>
            ) : null}
          </ul>
        </div>
      </div>

      {/* User row */}
      <div className="relative border-t border-border-subtle p-2">
        <button type="button" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-bg-hover" onClick={() => setUserMenuOpen((v) => !v)} aria-haspopup="menu" aria-expanded={userMenuOpen}>
          <Avatar name={user.name} size={26} color={user.color} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium text-text-primary">{user.name}</span>
            <span className="block truncate text-[11px] text-text-muted">{user.email}</span>
          </span>
          <ChevronDownIcon size={14} className="shrink-0 text-text-muted" />
        </button>
        <Menu open={userMenuOpen} onClose={() => setUserMenuOpen(false)}>
          <MenuItem onClick={() => { setUserMenuOpen(false); props.onOpenSettings(); }}><GearIcon size={14} /> Settings</MenuItem>
          <MenuItem onClick={() => { setUserMenuOpen(false); props.onLogout(); }}><LogoutIcon size={14} /> Log out</MenuItem>
        </Menu>
      </div>

      {/* Create calendar modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New calendar">
        <div className="flex flex-col gap-3">
          <Field label="Name" htmlFor="cal-name"><Input id="cal-name" placeholder="e.g. Personal" value={newName} onChange={(e) => setNewName(e.target.value)} autoFocus /></Field>
          <div>
            <span className="mb-1.5 block text-xs font-medium text-text-secondary">Color</span>
            <ColorPicker value={newColor} onChange={setNewColor} />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={creating} onClick={() => void submitCreate()}>Create calendar</Button>
          </div>
        </div>
      </Modal>

      {/* Edit calendar modal */}
      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title="Edit calendar">
        <div className="flex flex-col gap-3">
          <Field label="Name" htmlFor="cal-edit-name"><Input id="cal-edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} autoFocus /></Field>
          <div>
            <span className="mb-1.5 block text-xs font-medium text-text-secondary">Color</span>
            <ColorPicker value={editColor} onChange={setEditColor} />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button variant="primary" loading={savingEdit} onClick={() => void submitEdit()}>Save changes</Button>
          </div>
        </div>
      </Modal>

      {/* Share modal */}
      <Modal open={!!shareTarget} onClose={() => setShareTarget(null)} title={`Share “${shareTarget?.name ?? ""}”`}>
        <div className="flex flex-col gap-3">
          <p className="text-xs leading-relaxed text-text-secondary">Share with another Daypage user by email. Viewers can see events but cannot change them; editors can create and edit events.</p>
          {shareTarget && shareTarget.members.length ? (
            <ul className="flex flex-col gap-1.5" aria-label="Current members">
              {shareTarget.members.map((m) => (
                <li key={m.userId} className="flex items-center gap-2 text-[13px]">
                  <Avatar name={m.email} size={22} />
                  <span className="min-w-0 flex-1 truncate">{m.email}</span>
                  <span className="text-xs capitalize text-text-muted">{m.role}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <Field label="Email" htmlFor="share-email"><Input id="share-email" type="email" placeholder="colleague@example.test" value={shareEmail} onChange={(e) => setShareEmail(e.target.value)} autoFocus /></Field>
          <Field label="Role" htmlFor="share-role">
            <Select id="share-role" value={shareRole} onChange={(e) => setShareRole(e.target.value as "viewer" | "editor")}>
              <option value="viewer">Viewer — can view only</option>
              <option value="editor">Editor — can add and edit events</option>
            </Select>
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => setShareTarget(null)}>Cancel</Button>
            <Button variant="primary" loading={sharing} onClick={() => void submitShare()}>Share calendar</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Calendar color">
      {CALENDAR_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={`Color ${c}`}
          onClick={() => onChange(c)}
          className="flex h-7 w-7 items-center justify-center rounded-full text-white transition-transform hover:scale-105"
          style={{ background: c, boxShadow: value === c ? "0 0 0 2px var(--bg-panel), 0 0 0 4px var(--text-primary)" : undefined }}
        >
          {value === c ? <CheckIcon size={13} strokeWidth={3} /> : null}
        </button>
      ))}
    </div>
  );
}
