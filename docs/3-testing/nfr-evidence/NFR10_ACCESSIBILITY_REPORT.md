# NFR-10 Accessibility (WCAG 2.1 AA)

**Requirement:** all student-facing pages meet WCAG 2.1 Level AA (keyboard navigation, text contrast ≥ 4.5 : 1).
**Status:** **Partial.** Automated scans pass; a full manual audit has not been done.

## Built into the frontend

- A "Skip to content" link, plus landmarks (`header`, `nav`, `main`) and one `h1` per page.
- Every form field has a visible `<label>` connected to its input.
- Errors use `role="alert"`; success messages and toasts use `role="status"` / `aria-live="polite"`.
- A clear focus outline on every button, link and input (`:focus-visible`).
- Dialogs keep keyboard focus inside them (Tab wraps) and close with the Escape key.
- The exam timer has `role="timer"` and a spoken label. It is announced to screen readers only when time is running low, not every second.
- Answer options are buttons with `role="radio"` / `role="checkbox"` and `aria-checked`, so a screen reader announces them as choices. They are reached with Tab and chosen with Enter or Space.
- Text uses dark ink-blue on white or light paper backgrounds. The exact contrast ratios have not been measured yet (see below).
- Layouts reflow down to 360 px without horizontal scrolling.

**Known gaps found while writing this report:** form hints and field errors are not yet linked to their inputs with `aria-describedby`, and arrow keys do not move between answer options.

## Automated scan results (30 November 2026)

Tool: axe-core through Playwright, rules tagged `wcag2a` and `wcag2aa`, in Chrome 153.

| Page | Serious or critical violations |
|---|---:|
| Sign-in | 0 |
| Student dashboard (at 360 px) | 0 |
| Teacher exam editor with publish checklist | 0 |

## Not yet done

- **Exam-taking page and result page:** not yet in the automated scans.
- **Manual keyboard walkthrough** of the full student flow (sign-in → exam → submit → result).
- **Contrast measurement** of every text and colour combination with a contrast checker.
- **Screen-reader test** with NVDA (Windows) or VoiceOver (Mac).

Automated tools find only part of the WCAG problems, so full AA conformance is **not claimed** until the manual checks are done.
