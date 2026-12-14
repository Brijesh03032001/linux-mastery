# Design tokens

The source of truth is `src/styles/tokens.css`. This table documents intent.

## Colour

The look follows Linux Mint's Mint-Y theme: neutral greys, flat panels with a soft shadow, and one
mint-green accent. Light ("Mint-Y") is the default; dark is "Mint-Y-Dark".

| Token           | Light     | Dark      | Use                                                  |
| --------------- | --------- | --------- | ---------------------------------------------------- |
| `--bg`          | `#f2f2f2` | `#252525` | Page                                                 |
| `--surface`     | `#ffffff` | `#2e2e2e` | Cards, title bars                                    |
| `--surface-2`   | `#f7f7f7` | `#363636` | Insets                                               |
| `--surface-3`   | `#e8e8e8` | `#3f3f3f` | Pressed, tracks                                      |
| `--ink`         | `#2b2b2b` | `#e8e8e8` | Body text                                            |
| `--ink-muted`   | `#505050` | `#b8b8b8` | Secondary text                                       |
| `--ink-faint`   | `#5e5e5e` | `#adadad` | Tertiary text, still AA                              |
| `--accent`      | `#1a6d35` | `#6fcf84` | Links and accent text                                |
| `--accent-fill` | `#22803f` | `#4cbb68` | Filled buttons, selected items (with `--accent-ink`) |
| `--brand`       | `#35a854` | `#4cbb68` | Mint green for decoration only: rings, bars, icons   |
| `--danger`      | `#b3261e` | `#ff8b80` | Errors                                               |
| `--info`        | `#1a5fb4` | `#7fb5ff` | Information                                          |

All text tokens meet WCAG 2.2 AA (4.5:1) on `--bg`, `--surface`, `--surface-2` and `--surface-3`, and
on their own soft tint, in both themes. Terminals use the Tango palette, as the terminal does on a
Linux Mint desktop.

Terminal panels (`bg-term-bg`) stay dark in both themes. Inside them the text, surface and line
tokens switch to their dark-theme values, so every token class stays AA on the terminal.

Charts use the Okabe–Ito palette (colour-blind safe) and always pair colour with a second cue (shape, pattern or label).

## Type

| Role        | Face                                    | Notes                                             |
| ----------- | --------------------------------------- | ------------------------------------------------- |
| Headings    | Ubuntu Sans Variable, weight 650 to 700 | As on a Linux Mint desktop: one family throughout |
| UI and body | Inter Variable                          | 16 px base, 1.65 line height in prose             |
| Code        | JetBrains Mono Variable                 | Ligatures off in terminals                        |

Scale (rem): 0.75, 0.875, 1, 1.125, 1.25, 1.5, 1.875, 2.25, 3, 3.75.

## Space, radius, elevation

- 4 px grid. Section padding 96 px desktop, 56 px mobile.
- Radius: 6 (controls), 12 (cards), 20 (bento tiles).
- Elevation is a hairline plus a very soft shadow; the "glow" is a 1 px inner highlight and an amber focus ring.

## Motion

| Token        | Value                     | Use                                 |
| ------------ | ------------------------- | ----------------------------------- |
| `--dur-fast` | 150 ms                    | Hover, press                        |
| `--dur-base` | 220 ms                    | Panels, tabs                        |
| `--dur-slow` | 300 ms                    | Page and shared-element transitions |
| Spring       | stiffness 380, damping 32 | Interactive elements                |

`prefers-reduced-motion: reduce` disables transforms and auto-play; simulators show a static step view instead.
