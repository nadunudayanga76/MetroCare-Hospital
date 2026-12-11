# UI/UX Design System — Hospital Management System (HMS)

**Document Version:** 1.0  
**Phase:** Phase 02 — Architecture & Design Finalization

---

## 1. Visual Identity & Aesthetic Direction

The HMS interface is designed as a **commercial-grade clinical SaaS platform**—prioritizing clinical clarity, high scan speed, zero clutter, and trustworthy visual hierarchy across desktop, tablet, and mobile viewports.

### Color Palette (WCAG 2.1 AA Compliant)

| Token | Hex | Usage |
| :--- | :--- | :--- |
| **Navy 950 / 900 (Primary)** | `#0B1F33` / `#0F2942` | Sidebar rail, primary CTA buttons, modal headers, high-emphasis typography |
| **Navy 800 / 700** | `#163A5C` / `#1E4D7B` | Hover states on primary buttons, active nav rail surfaces |
| **Teal 600 / 500 (Secondary)** | `#0D9488` / `#14B8A6` | Clinical highlights, active indicators, secondary actions, positive clinical trends |
| **Teal 50** | `#F0FDFA` | Subtle clinical callout surfaces and active badge backgrounds |
| **Sky 600 / 100 (Accent)** | `#0284C7` / `#E0F2FE` | Focus rings, interactive links, informational badges, active chart accents |
| **Canvas Background** | `#F8FAFC` (`slate-50`) | Main workspace canvas providing crisp separation for elevated white cards |
| **Surface Elevated** | `#FFFFFF` | Cards, data tables, modals, top bar, form containers (`1px solid #E2E8F0`) |
| **Text Primary / Secondary / Muted** | `#0F172A` / `#475569` / `#64748B` | High-contrast readable typography hierarchy |
| **Semantic Success** | `#15803D` on `#DCFCE7` | Completed, Paid, Verified, Available, Normal vitals |
| **Semantic Warning** | `#B45309` on `#FEF3C7` | Pending, Partially Paid, Low Stock, Expiring Soon, Urgent |
| **Semantic Danger** | `#B91C1C` on `#FEE2E2` | Cancelled, Critical Lab Flag, Out of Stock, Expired, Overdue |

---

## 2. Typography & Numeric Precision

- **Primary UI Font:** `Inter`, system-ui, sans-serif (clean clinical readability at 12–16px).
- **Heading Font:** `Plus Jakarta Sans`, `Inter`, sans-serif (refined commercial SaaS display weight).
- **Numeric Discipline:** All patient IDs, financial totals, stock counts, vital signs, and lab reference values use `tabular-nums` (`font-variant-numeric: tabular-nums`) so columns align effortlessly.

---

## 3. Component & Layout Standards

1. **AppShell Layout:**
   - Fixed collapsible left sidebar (`260px` expanded / `76px` collapsed on desktop; slide-over drawer on tablet/mobile) rendered strictly from the user's granted permissions.
   - Sticky top navigation bar (`64px`) with dynamic breadcrumbs, quick search, live unread notification bell, idle-session safety indicator, and user profile menu.
2. **Data Tables (`DataTable`):**
   - Sticky headers, subtle zebra hover, server-side pagination footer (`Showing X–Y of Z`), column sort indicators, debounced search, filter bar, skeleton loading rows, actionable empty state, and error-retry banner.
3. **Forms & Modals:**
   - Explicit labels with required markers (`*`), inline Zod validation messages, disabled submission buttons with spinner while mutating, confirmation dialogs for destructive or financial actions, and toast feedback on success/error.
4. **Zero Decorative Elements:**
   - Every KPI card, chart, badge, button, and table action binds directly to live MongoDB-backed REST endpoints.
