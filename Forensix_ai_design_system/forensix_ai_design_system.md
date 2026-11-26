---
name: "ForensiX AI — Forensic Investigation System"
description: "A high-contrast, dark-first enterprise design system for digital forensics, evidence correlation, and incident reconstruction."
---

## Overview

ForensiX AI is an enterprise digital forensics investigation and evidence analysis platform built for DFIR teams, SOC analysts, and authorized investigators. The visual language combines the precision of a **Digital Forensics Lab** with the clarity of an **Enterprise Security Platform**.

The interface is **serious, structured, and distraction-free**. Every surface, badge, table column, and action exists to reduce analyst cognitive load across long investigations. The design prioritizes scannability, strict visual distinction between **Observed Evidence**, **Analyst Suspicion**, **Reconstructed Events**, and **Confirmed Findings**, and unambiguous evidence integrity states.

### Strict Visual Constraints (Do's and Don'ts)
- **Do NOT** use color gradients anywhere (no linear, radial, or mesh gradients on backgrounds, buttons, or text).
- **Do NOT** use glassmorphism (`backdrop-blur`), neon glow effects, or drop-shadow halos.
- **Do NOT** use decorative illustrations, marketing cards, meaningless sparklines, or gaming-style cybersecurity graphics.
- **Do NOT** use unnecessary rounded cards everywhere; use crisp `4px`–`6px` structural radii and `1px` hairline borders (`outline-subtle`) to separate workspace panels.
- **Do NOT** rely on color alone for status, integrity, or classification; always pair semantic color with explicit uppercase text labels and icons.
- **Do NOT** imply that deleted or missing evidence has been recovered when it has not; always surface `UNKNOWN` or `RECONSTRUCTED` states clearly.

## Colors

The palette is anchored in monochrome dark charcoal surfaces (`#1A1A1A`, `#252525`, `#2E2E2E`) paired with light silver (`#CFCFCF`), medium gray (`#7D7D7D`), and dark slate gray (`#545454`) borders and containers. Semantic status colors are reserved strictly for forensic integrity and classification signals:

- **Primary Action (`#CFCFCF` / `#252525`)**: Light silver (`#CFCFCF`) with very dark charcoal text (`#252525`) for primary investigation actions (`Sign In`, `+ New Case`, `Generate Forensic Report`).
- **Structural Borders & Secondary Containers (`#545454`, `#7D7D7D`)**: Dark slate gray and medium gray for crisp panel separation and secondary surfaces.
- **Semantic Status**: Success Green (`#22C55E`) for verified hashes and connected sources; Warning Amber (`#F59E0B`) for `SUSPICIOUS` items, `RECONSTRUCTED` events, and review queues; Critical Red (`#EF4444`) for `HASH MISMATCH`, critical severity, and anti-forensic indicators.

```yaml
colors:
  deep-navy: "#1A1A1A"
  midnight-navy: "#252525"
  dark-slate: "#2E2E2E"
  slate-elevated: "#383838"
  forensic-white: "#F8FAFC"
  light-gray: "#CFCFCF"
  medium-gray: "#7D7D7D"
  muted-gray: "#9A9A9A"
  cyan-accent: "#CFCFCF"
  secondary-blue: "#545454"
  warning-amber: "#F59E0B"
  critical-red: "#EF4444"
  success-green: "#22C55E"
  primary: "#CFCFCF"
  on-primary: "#252525"
  primary-container: "#545454"
  on-primary-container: "#F8FAFC"
  secondary: "#CFCFCF"
  on-secondary: "#252525"
  secondary-container: "#383838"
  on-secondary-container: "#F8FAFC"
  surface: "#252525"
  on-surface: "#F8FAFC"
  surface-container: "#2E2E2E"
  on-surface-container: "#F8FAFC"
  surface-variant: "#383838"
  on-surface-variant: "#CFCFCF"
  outline: "#3D3D3D"
  outline-strong: "#545454"
  error: "#EF4444"
  on-error: "#1A1A1A"
  error-container: "#410004"
  on-error-container: "#FFB3AD"
  warning: "#F59E0B"
  on-warning: "#1A1A1A"
  warning-container: "#472A00"
  on-warning-container: "#FFDDB8"
  success: "#22C55E"
  on-success: "#1A1A1A"
  success-container: "#003915"
  on-success-container: "#C5FFC9"
```

## Typography

ForensiX AI uses **Inter** across all interface headings, navigation, labels, and body copy for clean geometric legibility at high information density, paired with **Source Code Pro** (`mono`) for SHA-256 hashes, Evidence IDs (`EVD-0012`), Case IDs (`CASE-2026-0012`), IP addresses, timestamps, and tabular figures (`tabular-nums`).

```yaml
typography:
  display-md:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.4px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.1px
  title-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 19px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.5px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

ForensiX AI is a **desktop-first** multi-pane workspace designed for 1280px–1920px+ investigator monitors, with responsive table horizontal scrolling and collapsible panels for laptop and tablet viewports.

- **Persistent Shell**: Collapsible left navigation sidebar (`240px` expanded, `64px` collapsed with icon tooltips) on `midnight-navy` (`#0B1728`), paired with a `56px` sticky top bar on `midnight-navy` containing Current Case context, `Ctrl + K` Global Search, Quick Add, Notifications, System Status, and Analyst Profile.
- **Workspace Canvas**: Main content area sits on `deep-navy` (`#07111F`) with `24px` outer padding (`page-margin`) and `16px` (`gutter-md`) or `24px` (`gutter-lg`) grid gaps.
- **Split Investigation Views**: Detail screens (Evidence Detail, Investigation Detail) use structured 3-column CSS grids (Metadata | Content/Analysis | Investigation Actions) separated by `1px` `outline` borders.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 24px
```

## Elevation & Depth

ForensiX AI uses **Tonal Surface Layering + Crisp 1px Structural Borders** (`outline: #263143`). There are no drop shadows, no glow effects, and no translucent blurs.

1. **Base Canvas (`deep-navy`: `#07111F`)**: Root application background behind workspace grids.
2. **Primary Shell & Panels (`midnight-navy`: `#0B1728`)**: Left sidebar, top bar, and primary content panels.
3. **Elevated Surfaces (`dark-slate`: `#111C2B`)**: Table headers, nested evidence cards, active split-pane inspectors, and modal dialogs.
4. **Interactive Hover (`slate-elevated`: `#172438`)**: Table row hover, dropdown items, and secondary button hover.

## Shapes

Corner radii are restrained and architectural. Sharp, predictable geometry communicates forensic precision and keeps data tables aligned.

```yaml
rounded:
  none: 0px
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 10px
  full: 9999px
```

## Motion & Micro-interaction

Motion is minimal, deterministic, and functional. Interactive state changes (button hover, row selection, sidebar collapse) transition in `120ms`. Nothing bounces, pulses decoratively, or loops.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  panel-toggle:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone**: Objective, evidentiary, precise, and calm. Never alarmist, casual, or speculative.
- **Forensic Accuracy**: Never claim an attacker did something as absolute fact unless directly observed. Prefer *"Possible timestamp manipulation indicator detected"* or *"Probable file transfer (Confidence: 82%)"* over *"Hacker modified timestamp"*.
- **Classification Labels**: Always uppercase: `OBSERVED`, `CORRELATED`, `RECONSTRUCTED`, `SUSPICIOUS`, `UNKNOWN`.
- **Integrity Badges**: Always uppercase: `HASH VERIFIED`, `HASH MISMATCH`, `READ ONLY`, `ORIGINAL`, `WORKING COPY`, `INTEGRITY UNKNOWN`.
- **Action Labels**: Verb-first and outcome-specific (`Add Suspicion`, `Verify Hash`, `Convert to Finding`, `Generate Forensic Report`).
- **Timestamps & IDs**: ISO-friendly or unambiguous UTC timestamps (`2026-11-26 10:32:14 UTC`) and consistent ID prefixes (`CASE-2026-0012`, `EVD-0012`, `SUS-0004`, `EVT-0018`, `FND-0001`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
