"use client";

import { useEffect, useState } from "react";
import type { PublicUser, SettingsDTO, ViewKind } from "@/lib/domain/types";
import { api, ApiClientError } from "@/lib/api-client";
import { Button, Field, Input, Modal, Select, Switch } from "@/components/ui/primitives";

interface Props {
  open: boolean;
  user: PublicUser;
  settings: SettingsDTO;
  onClose: () => void;
  onSaved: (settings: SettingsDTO, user: PublicUser | null) => void;
  onError: (msg: string) => void;
  onToast: (msg: string) => void;
}

export function SettingsModal({ open, user, settings, onClose, onSaved, onError, onToast }: Props) {
  const [name, setName] = useState(user.name);
  const [weekStartsOn, setWeekStartsOn] = useState<0 | 1>(settings.weekStartsOn);
  const [defaultView, setDefaultView] = useState<ViewKind>(settings.defaultView);
  const [timeFormat, setTimeFormat] = useState<"24h" | "12h">(settings.timeFormat);
  const [showWeekends, setShowWeekends] = useState(settings.showWeekends);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const t = setTimeout(() => {
      if (cancelled) return;
      setName(user.name);
      setWeekStartsOn(settings.weekStartsOn);
      setDefaultView(settings.defaultView);
      setTimeFormat(settings.timeFormat);
      setShowWeekends(settings.showWeekends);
      setError(null);
    }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [open, user.name, settings]);

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      const data = await api.patch<{ settings: SettingsDTO; user: PublicUser | null }>("/api/settings", {
        name: name.trim(),
        weekStartsOn,
        defaultView,
        timeFormat,
        showWeekends,
      });
      onSaved(data.settings, data.user);
      onToast("Settings saved");
      onClose();
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Could not save settings";
      setError(msg);
      onError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Settings">
      <div className="flex flex-col gap-4">
        {error ? <p className="text-xs text-danger" role="alert">{error}</p> : null}
        <Field label="Display name" htmlFor="set-name"><Input id="set-name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Email" htmlFor="set-email" hint="Your sign-in email cannot be changed in this demo."><Input id="set-email" value={user.email} disabled /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Week starts on" htmlFor="set-week">
            <Select id="set-week" value={weekStartsOn} onChange={(e) => setWeekStartsOn(Number(e.target.value) as 0 | 1)}>
              <option value={1}>Monday</option>
              <option value={0}>Sunday</option>
            </Select>
          </Field>
          <Field label="Default view" htmlFor="set-view">
            <Select id="set-view" value={defaultView} onChange={(e) => setDefaultView(e.target.value as ViewKind)}>
              <option value="week">Week</option>
              <option value="month">Month</option>
              <option value="day">Day</option>
              <option value="schedule">Schedule</option>
            </Select>
          </Field>
        </div>
        <Field label="Time format" htmlFor="set-time">
          <Select id="set-time" value={timeFormat} onChange={(e) => setTimeFormat(e.target.value as "24h" | "12h")}>
            <option value="24h">24-hour (14:00)</option>
            <option value="12h">12-hour (2:00 PM)</option>
          </Select>
        </Field>
        <Switch checked={showWeekends} onChange={setShowWeekends} label="Show weekends" />
        <div className="flex justify-end gap-2 border-t border-border-subtle pt-3">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={saving} onClick={() => void save()}>Save settings</Button>
        </div>
      </div>
    </Modal>
  );
}
