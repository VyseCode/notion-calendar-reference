export type Rsvp = "pending" | "accepted" | "declined" | "maybe";
export type RecurrenceFreq = "daily" | "weekly" | "monthly";
export type CalendarRole = "viewer" | "editor";
export type ViewKind = "week" | "month" | "day" | "schedule";

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  color: string;
}

export interface CalendarMemberDTO {
  userId: string;
  email: string;
  role: CalendarRole;
}

export interface CalendarDTO {
  id: string;
  ownerId: string;
  name: string;
  color: string;
  description: string;
  members: CalendarMemberDTO[];
  myRole: "owner" | CalendarRole;
  createdAt: string;
  updatedAt: string;
}

export interface GuestDTO {
  userId: string | null;
  email: string;
  name: string;
  rsvp: Rsvp;
}

export interface RecurrenceDTO {
  freq: RecurrenceFreq;
  interval: number;
  until: string | null;
  count: number | null;
}

export interface EventDTO {
  id: string;
  calendarId: string;
  ownerId: string;
  title: string;
  description: string;
  location: string;
  start: string;
  end: string;
  allDay: boolean;
  recurrence: RecurrenceDTO | null;
  reminders: number[];
  guests: GuestDTO[];
  showAs: "busy" | "free";
  notePageId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OccurrenceDTO extends EventDTO {
  occurrenceStart: string;
  occurrenceEnd: string;
  isRecurringInstance: boolean;
}

export interface SettingsDTO {
  weekStartsOn: 0 | 1;
  defaultView: ViewKind;
  timeFormat: "24h" | "12h";
  showWeekends: boolean;
}

export interface NotePageDTO {
  id: string;
  eventId: string;
  title: string;
  body: string;
  updatedAt: string;
}
