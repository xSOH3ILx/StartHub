---
name: StartHub
description: Persian RTL new tab for finding and managing saved sites.
colors:
  aqua-splash: "#85ced1"
  aqua-splash-ink: "#12282a"
  accent: "#2563eb"
  canvas: "#000000"
  surface: "#070709"
  surface-subtle: "#111115"
  border: "#23232b"
  ink: "#fafafa"
  ink-muted: "#a1a1aa"
typography:
  headline: {fontFamily: "Vazirmatn, system-ui, -apple-system, sans-serif", fontSize: "1.5rem", fontWeight: 700, lineHeight: 1.625}
  title: {fontFamily: "Vazirmatn, system-ui, -apple-system, sans-serif", fontSize: "1rem", fontWeight: 650}
  label: {fontFamily: "Vazirmatn, system-ui, -apple-system, sans-serif", fontSize: "0.875rem", fontWeight: 600}
rounded:
  lg: "0.5rem"
  xl: "0.75rem"
  2xl: "1rem"
spacing:
  dense: "0.75rem"
  regular: "1rem"
  sidebar: "2rem"
components:
  add-site: {backgroundColor: "{colors.aqua-splash}", textColor: "{colors.aqua-splash-ink}", rounded: "{rounded.xl}", height: "3rem"}
  button-primary: {backgroundColor: "{colors.accent}", rounded: "{rounded.xl}"}
  button-secondary: {backgroundColor: "{colors.surface-subtle}", rounded: "{rounded.xl}"}
  button-ghost: {textColor: "{colors.ink-muted}", rounded: "{rounded.xl}"}
  button-danger: {rounded: "{rounded.xl}"}
  search: {backgroundColor: "{colors.surface}", rounded: "{rounded.xl}", height: "3rem"}
  workspace: {textColor: "{colors.ink}", rounded: "{rounded.xl}"}
  group: {backgroundColor: "{colors.surface}", rounded: "{rounded.2xl}", padding: "{spacing.regular}"}
---

# Design System: StartHub

## Overview

StartHub keeps the current workspace in sight while readers scan groups of saved sites. Persian names lead each row. Favicons, domains and shortcuts help distinguish similar entries.

- Right-to-left navigation
- Compact, flat groups
- Visible keyboard focus

## Colors

**The Aqua Splash Rule.** Reserve Aqua Splash for the current workspace, search focus and افزودن سایت.

Use blue for ordinary primary actions, selected results and drop targets. The tokens above show AMOLED. Use the semantic palette in `src/entrypoints/newtab/style.css` for light, dark, glass and AMOLED themes. Light mode darkens the Aqua focus outline.

## Glass

Fresh installations start on a midnight navy canvas (#06112b), with the local wave image behind the interface. Preserve the existing saved theme. Group panels and search combine a tinted surface at 76% opacity with a subtle inner highlight. Keep menus and dialogs opaque. Use the local 48px logo wells at normal density and the existing compact size in dense mode.

The background remains static. A small highlight follows the wave once by default, after the first paint opportunity. Offer continuous and off options. Respect reduced motion and pause in hidden tabs. Avoid full-screen animated transforms or per-panel backdrop filters.

## Typography

Use local Vazirmatn for workspace headings, group titles and site labels. Set domains in muted 11px text and shortcuts in 10px Vazirmatn. Keep counts tabular.

## Layout

Fill the available viewport width with 12–24px side padding. Center the Persian date between equal grid tracks at 18px, or 16px below 40rem. Below 64rem, workspaces scroll horizontally above the content. Below 40rem, give tabs their own row and stack search above the actions. At 64rem, place the sticky 14rem sidebar on the right with a 2rem gap. At 80rem, increase these to 16rem and 2.5rem.

Grid view adds site columns as group width reaches 26, 42 and 56rem, up to the configured count. List view keeps one column and exposes row actions. At 32rem of container width, list metadata sits beside the name. Dense mode reduces group gaps from 16px to 12px.

## Elevation & Depth

Use surface contrast and thin borders for resting groups. Lift the dragged group with the theme’s elevated shadow.

## Shapes

Use 16px corners on groups, 12px on workspace rows, search and site tiles, and 8px on small buttons.

## Components

- **Workspace navigation** pairs a tinted selection with a thin outline. Inactive rows gain a neutral fill on hover.
- **Search** has a 2px focus outline and matching icon. Keep both adjacent actions at least 48px tall.
- **Groups** collapse from the title. In grid view on a fine pointer, reveal site controls on hover or keyboard focus. Respect reduced motion.

## Do's and Don'ts

- Do isolate domains and shortcuts left to right inside the Persian layout.
- Don't use Aqua Splash for group creation or grid and list controls.
