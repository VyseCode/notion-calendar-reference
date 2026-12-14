# Daypage — Anatomy Map (inspired by Notion Calendar web)

## Layout (desktop ≥1280)
- **Left rail 264px**: brand row (logo mark + "Daypage" + workspace chevron), search field, "Create" primary button, mini-month (month title + ‹ ›, weekday header row, 6×7 cells 28px), "My calendars" list (color checkbox squares 16px, name, hover `…` menu), user row at bottom (avatar, name, gear).
- **Header 52px**: prev/next chevron buttons, Today button, date-range title (e.g. "Dec 14 – 20, 2026"), right side: view segmented control (Week/Month/Day/Schedule), search icon-button, avatar.
- **Main grid**: week view = time gutter 56px + 7 columns; all-day row under day headers; hour rows 48px (1h), hairline borders; event blocks rounded 6px, calendar-color tinted bg + left color bar, title 12px medium, time 11px muted. Month view = 7-col cells min-height 96px with chips. Day view = single wide column. Schedule = grouped agenda rows.
- **Right panel 320px** (toggleable): selected-day agenda list; tabs: Agenda / Focus / Digest / Notes.
- Separation by hairline borders (`--border-subtle`) + white surfaces, not shadows (menus/modals only).

## Typography
System sans stack (Inter-like): 13px base UI, 12px secondary, 11px micro-labels uppercase tracking-wide for weekday headers, 20px semibold month titles, 15px semibold panel titles. Weights 400/500/600.

## Color tokens (light, Notion-Calendar-like)
- `--bg-app:#ffffff`, `--bg-rail:#fbfbfa`, `--bg-panel:#ffffff`, `--bg-hover:#f5f5f4`, `--bg-active:#efefed`
- `--text-primary:#37352f`, `--text-secondary:#6b6b66`, `--text-muted:#9b9b94`
- `--border-subtle:#e9e9e6`, `--border-strong:#dcdcd6`
- `--accent:#2383e2` (Daypage blue), `--danger:#d64541`, `--success:#2f9e6e`
- Calendar palette: blue #2383e2, green #2f9e6e, amber #d9930d, rose #d6456b, violet #7b5ea7, teal #0f8b8d, gray #787774.

## Density & motion
Compact: 28px mini-month cells, 32px rail rows, 48px hour rows. Hover = one token step bg. Transitions 120ms ease-out opacity/background. Focus ring 2px accent offset 1px. `prefers-reduced-motion` collapses animation.

## Responsive
≥1024 full rails. 768–1023 left rail icon-collapsed (mini-month hidden), right panel overlays. <768 single pane: rail becomes top bar with calendar drawer button; grid scrolls horizontally min-width 560px for week.

## Icons
Inline SVG 24px grid, stroke 1.8, rounded caps, currentColor. Sizes 16 inline / 20 nav / 24 header. No emoji chrome.
