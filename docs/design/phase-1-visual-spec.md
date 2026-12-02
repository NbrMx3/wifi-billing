# NetControl WiFi — Phase 1 Visual Spec

## Brand board

| Token | Value | Use |
| --- | --- | --- |
| Primary navy | `#101B32` | Brand, headings, dark surfaces |
| Primary blue | `#2563EB` | Primary actions, links, focus |
| Light blue | `#EFF6FF` | Selected states, soft highlights |
| Canvas | `#F8FAFC` | Application background |
| White | `#FFFFFF` | Cards and form surfaces |
| Success | `#16A34A` | Online and completed states |
| Warning | `#F59E0B` | Pending states and highlights |
| Danger | `#DC2626` | Errors and expired states |
| Text | `#172033` | Primary readable text |
| Muted text | `#64748B` | Supporting labels |

**Personality:** dependable, fast, and approachable. Use an Inter-like sans-serif, generous whitespace, quiet borders, restrained shadows, rounded 14–18px cards, and crisp line icons. Product UI stays light; navy is reserved for brand emphasis and strong contrast. Responsive layouts prioritize a compact mobile purchase flow and a wider desktop package grid.

## Sitemap

```text
NetControl WiFi
├── Customer portal
│   ├── Captive portal / package selection
│   ├── Purchase confirmation
│   ├── M-Pesa checkout
│   ├── Payment success
│   ├── Active subscription
│   └── Expired subscription / renewal
└── Administration
    ├── Login
    ├── Dashboard
    ├── Customers ── Customer profile
    ├── Packages
    ├── Hotspot sessions
    ├── Payments ── M-Pesa management
    ├── Revenue analytics
    ├── Vouchers
    ├── Routers ── Add router ── Configuration wizard ── Script generator
    ├── Network monitoring
    ├── Support tickets
    ├── Notifications
    ├── Staff and roles
    ├── Audit logs
    └── System settings
```

## Captive portal wireframe — desktop

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ [NC] NetControl WiFi                                  Help centre  •  Online │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│                    [●] Connected to NetControl_Guest                        │
│                       Welcome to better WiFi                                │
│             Pick a plan and get online in less than a minute.               │
│                                                                              │
│  CHOOSE YOUR PLAN                                                           │
│  ┌───────────┐ ┌───────────┐ ┌───────────┐ ┌───────────┐ ┌───────────┐     │
│  │ Quick 30  │ │ Starter 2H│ │ Standard  │ │ Half Day  │ │ Daily     │     │
│  │ KSh 5     │ │ KSh 10   │ │ KSh 15   │ │ KSh 19   │ │ KSh 30   │     │
│  │ Select →  │ │ Select → │ │ Select → │ │ Select → │ │ Select → │     │
│  └───────────┘ └───────────┘ └───────────┘ └───────────┘ └───────────┘     │
│  ┌───────────┐ ┌───────────┐ ┌───────────┐                                  │
│  │ Two Days  │ │ Mini Week │ │ Weekly    │ │ Monthly   │                   │
│  │ KSh 50    │ │ KSh 120  │ │ KSh 150  │ │ KSh 600  │                   │
│  │ Select →  │ │ Select → │ │ Select →  │                                  │
│  └───────────┘ └───────────┘ └───────────┘                                  │
│                                                                              │
│  ┌────────────────────────────────────────┐  Secure M-Pesa checkout         │
│  │ M-Pesa number  [ +254 7__ ___ ___ ]    │  Encrypted • No hidden fees     │
│  │ [ Continue with M-Pesa  → ]            │  Need help? +254 700 000 000    │
│  └────────────────────────────────────────┘                                 │
└──────────────────────────────────────────────────────────────────────────────┘
```

## Administrator dashboard wireframe — desktop

```text
┌───────────────────┬─────────────────────────────────────────────────────────┐
│ NetControl        │ Search anything…           Help   Alerts   Admin avatar │
│                   ├─────────────────────────────────────────────────────────┤
│ Overview          │ Home / Overview                                         │
│ Customers         │ Dashboard                      [Last 30 days ▾] [Export] │
│ Packages          │                                                         │
│ Sessions          │ ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────┐ │
│ Payments          │ │ Revenue    │ │ Customers  │ │ Sessions   │ │ Routers│ │
│ Routers           │ └────────────┘ └────────────┘ └────────────┘ └────────┘ │
│ Reports           │ ┌────────────────────────────┐ ┌──────────────────────┐ │
│ Support           │ │ Revenue over time          │ │ Live network status  │ │
│ Settings          │ │ Interactive chart          │ │ Router / session list│ │
│                   │ └────────────────────────────┘ └──────────────────────┘ │
│                   │ Recent transactions table                                │
└───────────────────┴─────────────────────────────────────────────────────────┘
```

## Mobile customer portal wireframe — 390px

```text
┌──────────────────────────────┐
│ [NC] NetControl      Support │
│ ● Connected · Guest WiFi     │
├──────────────────────────────┤
│ Welcome to better WiFi       │
│ Choose a plan to get online. │
│                              │
│ CHOOSE YOUR PLAN             │
│ ┌──────────────────────────┐ │
│ │ Quick 30       KSh 5     │ │
│ │ 30 minutes      [Select] │ │
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │
│ │ Starter 2H    KSh 10     │ │
│ │ 2 hours        [Select]  │ │
│ └──────────────────────────┘ │
│ … six more plans             │
│                              │
│ M-PESA PHONE NUMBER           │
│ [ +254 7__ ___ ___ ]         │
│ [ Pay securely with M-Pesa ] │
│ Secure checkout · Help       │
└──────────────────────────────┘
```

## UI component inventory

- **Brand:** WiFi mark, wordmark, connection indicator, support link.
- **Navigation:** responsive portal header, breadcrumbs, admin sidebar, top bar.
- **Packages:** plan card, duration/price pair, popular badge, selected state.
- **Forms:** labeled phone input, inline validation, primary/secondary buttons.
- **Transactions:** confirmation dialog, M-Pesa payment state, result notice.
- **Data:** searchable/filterable tables, KPI cards, chart, status badges.
- **Feedback:** skeleton, empty state, error state, success state, toast.
- **Admin controls:** date range, search, filters, pagination, export, modal.
- **Accessibility:** visible keyboard focus, semantic labels, dialog semantics, status announcements, reduced-motion support.

## Phase 1 implementation boundary

This is the visual handoff for the design phase. Per the project phase plan, Phase 1 establishes architecture and initializes the project; the actual design system and captive portal are Phase 2 and wait for approval. Captive-portal package data is: Quick 30 — KSh 5 / 30 minutes; Starter 2H — KSh 10 / 2 hours; Standard 6H — KSh 15 / 6 hours; Half Day — KSh 19 / 12 hours; Daily — KSh 30 / 24 hours; Two Days — KSh 50 / 48 hours; Mini Week — KSh 120 / 4 days; Weekly — KSh 150 / 7 days; Monthly — KSh 600 / 30 days.
