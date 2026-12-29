# DESIGN.md — 电商选品与利润测算工作台 (E-commerce Product Research & Profit Lab)

## 1. Aesthetic Direction: Swiss Precision Instrument × Alpine Liquid

A local-first commercial analysis workbench designed for real e-commerce operators. It pairs the structural clarity and tabular rigor of a Swiss financial instrument with the tactile native-feeling chrome of iOS / Alpine Liquid on mobile.

### Anti-Slop Commitments
- **No navy-gold / neon dark mode**: Dark mode uses pure neutral obsidian (`#0B0B0D` canvas, `#141417` elevated surface, `#1C1C21` secondary surface) with zero blue hue shift and zero corner radial gradients.
- **No nested cards**: Hierarchy is created via surface step, spacing, typography weight, and subtle hairline borders (`rgba(15, 23, 42, 0.08)` light / `rgba(255, 255, 255, 0.08)` dark) — never bordered cards inside bordered cards.
- **Strict Two-Layer Material Model**: Frosted glass (`backdrop-filter: blur(20px) saturate(180%)`) is reserved exclusively for floating chrome (mobile bottom navigation capsule, sticky top bar, modal sheets). Content panels are opaque matte surfaces.
- **No tracked uppercase mono eyebrows**: Headings carry hierarchy through size, weight, and spacing. Auxiliary labels use normal sentence case.
- **Consistent Vector Iconography**: 100% `lucide-react` stroke icons (`strokeWidth={1.75}`); zero Emoji icons in UI chrome.
- **Tabular Precision**: Every monetary figure, percentage, rate, weight, and unit count enforces `font-variant-numeric: tabular-nums`.

## 2. Color System

### Light Mode (Default Daytime Workbench)
- Canvas: `#F2F3F5`
- Surface (Primary Panel): `#FFFFFF`
- Surface Subtle (Recessed Input / Instrument Slot): `#EAECEF`
- Hairline Border: `rgba(15, 23, 42, 0.09)`
- Text Primary: `#111827`
- Text Secondary: `#4B5563`
- Text Muted: `#6B7280`
- Brand Primary (Business Cobalt): `#0F4C81` (hover `#0B3B66`, soft tint `rgba(15, 76, 129, 0.08)`)
- Profit Signal (Emerald): `#0E7C55` (soft tint `rgba(14, 124, 85, 0.10)`)
- Risk / Warning Signal (Amber Orange): `#C2570A` (soft tint `rgba(194, 87, 10, 0.10)`)
- Loss / Danger Signal (Crimson): `#C81E1E` (soft tint `rgba(200, 30, 30, 0.10)`)

### Dark Mode (Neutral Obsidian Studio)
- Canvas: `#0B0B0D`
- Surface (Primary Panel): `#141417`
- Surface Subtle: `#1D1D22`
- Hairline Border: `rgba(255, 255, 255, 0.09)`
- Text Primary: `#F4F4F5`
- Text Secondary: `#A1A1AA`
- Text Muted: `#71717A`
- Brand Primary: `#4F9CF9` (soft tint `rgba(79, 156, 249, 0.14)`)
- Profit Signal: `#34D399` (soft tint `rgba(52, 211, 153, 0.14)`)
- Risk Signal: `#FB923C` (soft tint `rgba(251, 146, 60, 0.14)`)
- Loss Signal: `#F87171` (soft tint `rgba(248, 113, 113, 0.14)`)

## 3. Typography & Spacing
- Font Stack: `'Inter', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif`
- Page Title: `24–28px`, weight `650`, line-height `1.2`, tracking `-0.02em`
- Section Title: `16–18px`, weight `600`, line-height `1.3`
- Body: `14–15px`, line-height `1.55`
- Mobile Form Inputs: minimum `16px` (`@media (pointer: coarse)`) to eliminate iOS Safari auto-zoom without disabling pinch-zoom.
- Concentric Radii: outer container `16px`, padding `6px`, inner active pill `10px`.

## 4. Signature Element
- **Unit Economics Margin Waterfall Strip**: On the home dashboard and profit workbench, a live proportional bar decomposes Selling Price into COGS, Platform Fees, Logistics, Marketing, Refund Reserve, Tax, and Net Profit — immediately revealing where margin leaks.

## 5. Mobile-Native Craft
- `viewport-fit=cover` + `interactive-widget=resizes-content` + `env(safe-area-inset-top/bottom)` for iPhone Dynamic Island and home indicator.
- `100dvh` app shell, `overscroll-behavior-y: none` on root, `overscroll-behavior: contain` on inner drawers/lists.
- All `:hover` rules gated inside `@media (hover: hover) and (pointer: fine)`.
- All interactive controls include `touch-action: manipulation`, `-webkit-tap-highlight-color: transparent`, `user-select: none`, minimum `44px` tap target, and `:active { transform: scale(0.97) }` with `cubic-bezier(0.23, 1, 0.32, 1)`.
- Dynamic `<meta name="theme-color">` synchronized with light/dark mode toggle.
