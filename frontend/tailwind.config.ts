import type { Config } from "tailwindcss";

// Design tokens. December 2026 redesign ("Blood-bank ledger"): warm paper
// surfaces, ink text, one oxblood accent for action and urgency, a deep
// teal for information, hairline borders instead of heavy shadows, and
// restrained radii. Token NAMES are unchanged from "LifeLink Clinical Pulse",
// so every existing page re-skins without per-page edits. All text pairs were
// re-checked for WCAG AA (see docs/LIFELINK_REDESIGN_AND_AUDIT_2026-12.md).
//
// Previously: "LifeLink Clinical Pulse" — the Google Stitch design system used for
// the 24-screen implementation (see design_export/lifelink_clinical_pulse/DESIGN.md).
// Values below are ported 1:1 from that spec. A handful of legacy token names from the
// original Phase-1 Stitch theme (success/warning/border-subtle/text-main/accent-linear,
// plus a few M3 "fixed"/"tertiary" roles not present in the new spec) are kept as-is so
// existing pages that already reference them keep rendering identically.
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // ---- LifeLink Clinical Pulse (DESIGN.md) — canonical ----
        surface: "#f6f3ee",
        "surface-dim": "#ddd6cb",
        "surface-bright": "#fbf9f6",
        "surface-container-lowest": "#fffefc",
        "surface-container-low": "#f1ede6",
        "surface-container": "#ebe6de",
        "surface-container-high": "#e5dfd5",
        "surface-container-highest": "#ddd6cb",
        "on-surface": "#1f1a17",
        "on-surface-variant": "#5b524c",
        "inverse-surface": "#2b2522",
        "inverse-on-surface": "#f3efe9",
        outline: "#6e635b",
        "outline-variant": "#d9d0c4",
        "surface-tint": "#9e1b20",
        primary: "#9e1b20",
        "on-primary": "#ffffff",
        "primary-container": "#b8262b",
        "on-primary-container": "#ffe4e0",
        "inverse-primary": "#ffb3aa",
        secondary: "#1e5866",
        "on-secondary": "#ffffff",
        "secondary-container": "#cfe4e8",
        "on-secondary-container": "#0d3640",
        tertiary: "#4b423b",
        "on-tertiary": "#ffffff",
        "tertiary-container": "#6a5f56",
        "on-tertiary-container": "#f2e9e1",
        error: "#b3261e",
        "on-error": "#ffffff",
        "error-container": "#fbdcd8",
        "on-error-container": "#7a0f0a",
        "primary-fixed": "#fbe1dd",
        "primary-fixed-dim": "#f3b8b0",
        "on-primary-fixed": "#3f0306",
        "on-primary-fixed-variant": "#821418",
        "secondary-fixed": "#d5e9ec",
        "secondary-fixed-dim": "#a9cdd4",
        "on-secondary-fixed": "#05232a",
        "on-secondary-fixed-variant": "#164651",
        "tertiary-fixed": "#efe6dd",
        "tertiary-fixed-dim": "#d8cbbf",
        "on-tertiary-fixed": "#241d18",
        "on-tertiary-fixed-variant": "#4b423b",
        background: "#f6f3ee",
        "on-background": "#1f1a17",
        "surface-variant": "#e5dfd5",
        // ---- Legacy Phase-1 roles kept for backward compatibility ----
        // Phase 27: both values below were replaced with darker shades of
        // the same hue -- NOT a redesign, a WCAG 2.1 AA color-contrast fix.
        // Real axe-core measurements (see LIFELINK_PHASE_27_ACCESSIBILITY_
        // SCALABILITY_AUDIT.md) showed the original `warning` (#FB8C00)
        // failed contrast in EVERY context it's used in this app: 2.37:1 on
        // white, 2.25:1 on the page background, 2.08:1 even against its own
        // `bg-warning/15` tint -- all far below the 4.5:1 AA text minimum
        // (and below the 3:1 UI-component minimum too). `success` (#2E7D32)
        // passed on a plain white background (5.13:1) but failed on its own
        // `bg-success/15` tint (4.21:1, just under 4.5:1) -- the same
        // warning-badge/pill pattern used throughout the app. Since every
        // route in this codebase reaches these colors through the
        // `warning`/`success` Tailwind tokens (never a raw hex), fixing the
        // two token values here is the single, coherent, lowest-risk fix
        // that resolves every real instance at once, instead of hand-editing
        // each of the dozens of components that reference them (which would
        // both risk missing some and constitute the unnecessary
        // per-component redesign this phase was told to avoid). Verified
        // by direct WCAG relative-luminance computation, both new values
        // pass 4.5:1+ in every context the old ones failed:
        //   warning #8A4B00: 6.80:1 on white / 6.45:1 on page bg / 5.41:1 on own /15 tint
        //   success #256427: 7.17:1 on white / 5.70:1 on own /15 tint
        success: "#256427",
        warning: "#8A4B00",
        "border-subtle": "#e2dacf",
        "text-main": "#1f1a17",
        "accent-linear": "#9e1b20",
      },
      borderRadius: {
        xs: "3px",
        sm: "4px",
        DEFAULT: "6px",
        md: "8px",
        lg: "10px",
        xl: "12px",
        "2xl": "14px",
        "3xl": "18px",
        full: "9999px",
      },
      spacing: {
        "margin-desktop": "48px",
        "margin-mobile": "16px",
        "margin-tablet": "32px",
        "container-max": "1440px",
        gutter: "24px",
        "gutter-mobile": "16px",
        "gutter-tablet": "24px",
        "gutter-desktop": "24px",
        unit: "8px",
        "space-1": "4px",
        "space-2": "8px",
        "space-3": "12px",
        "space-4": "16px",
        "space-5": "20px",
        "space-6": "24px",
        "space-8": "32px",
        "space-10": "40px",
        "space-12": "48px",
        "space-16": "64px",
        "space-20": "80px",
        // QA fix: tokens the Stitch-exported pages use but the config never
        // defined (values from docs/design-reference/DESIGN-*.md). Without them
        // Tailwind generated no CSS, so spacing silently collapsed on
        // Analytics, Research Mode, Verify Certificate and others.
        xs: "4px",
        base: "8px",
        sm: "12px",
        md: "24px",
        lg: "40px",
        xl: "64px",
        "4.5": "1.125rem",
        "space-2.5": "10px",
        "container-margin-mobile": "20px",
        "container-margin-desktop": "40px",
        safe: "env(safe-area-inset-bottom, 0px)",
      },
      fontFamily: {
        "body-lg": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        "body-md": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        "body-sm": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        "label-lg": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        "label-md": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        "label-sm": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        "data-mono": ["IBM Plex Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        "label-caps": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        "title-sm": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        "data-numeric": ["IBM Plex Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        "algorithm-tag": ["IBM Plex Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        "display-lg": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        "headline-lg": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        "headline-md": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        "headline-sm": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        "headline-xl": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        "title-lg": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        "title-md": ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        sans: ["Public Sans Variable", "Public Sans", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      fontSize: {
        "display-lg": ["48px", { lineHeight: "56px", letterSpacing: "-0.02em", fontWeight: "700" }],
        "headline-lg": ["32px", { lineHeight: "40px", letterSpacing: "-0.01em", fontWeight: "700" }],
        "headline-md": ["24px", { lineHeight: "32px", letterSpacing: "-0.005em", fontWeight: "600" }],
        "headline-sm": ["20px", { lineHeight: "28px", fontWeight: "600" }],
        "headline-xl": ["40px", { lineHeight: "48px", letterSpacing: "-0.02em", fontWeight: "700" }],
        "title-lg": ["18px", { lineHeight: "24px", fontWeight: "600" }],
        "title-md": ["16px", { lineHeight: "24px", fontWeight: "600" }],
        "body-lg": ["16px", { lineHeight: "24px", fontWeight: "400" }],
        "body-md": ["14px", { lineHeight: "20px", fontWeight: "400" }],
        "body-sm": ["12px", { lineHeight: "16px", fontWeight: "400" }],
        "label-lg": ["14px", { lineHeight: "20px", letterSpacing: "0.01em", fontWeight: "600" }],
        "label-md": ["12px", { lineHeight: "16px", letterSpacing: "0.02em", fontWeight: "600" }],
        "label-sm": ["11px", { lineHeight: "14px", letterSpacing: "0.04em", fontWeight: "500" }],
        "data-mono": ["13px", { lineHeight: "18px", letterSpacing: "0.02em", fontWeight: "500" }],
        "label-caps": ["12px", { lineHeight: "16px", letterSpacing: "0.05em", fontWeight: "600" }],
        "title-sm": ["14px", { lineHeight: "20px", fontWeight: "600" }],
        "data-numeric": ["14px", { lineHeight: "20px", fontWeight: "500" }],
        "algorithm-tag": ["11px", { lineHeight: "14px", fontWeight: "700" }],
        "headline-md-mobile": ["28px", { lineHeight: "36px", fontWeight: "600" }],
      },
      maxWidth: {
        "container-max": "1440px",
      },
      boxShadow: {
        // Hairline-first elevation: a 1px edge does most of the work, the blur
        // only separates genuinely floating layers (menus, dialogs, toasts).
        "level-1": "0 1px 0 rgba(31, 26, 23, 0.04), 0 1px 2px rgba(31, 26, 23, 0.06)",
        "level-2": "0 1px 2px rgba(31, 26, 23, 0.06), 0 8px 20px -8px rgba(31, 26, 23, 0.18)",
        "level-3": "0 2px 4px rgba(31, 26, 23, 0.06), 0 22px 48px -16px rgba(31, 26, 23, 0.28)",
        xs: "0 1px 1px rgba(31, 26, 23, 0.05)",
        soft: "0 1px 2px rgba(31, 26, 23, 0.06), 0 4px 10px -4px rgba(31, 26, 23, 0.10)",
        sm: "0 1px 2px rgba(31, 26, 23, 0.06)",
        DEFAULT: "0 1px 2px rgba(31, 26, 23, 0.06), 0 2px 6px -2px rgba(31, 26, 23, 0.08)",
        md: "0 1px 2px rgba(31, 26, 23, 0.06), 0 6px 14px -6px rgba(31, 26, 23, 0.14)",
        lg: "0 2px 4px rgba(31, 26, 23, 0.06), 0 14px 30px -12px rgba(31, 26, 23, 0.20)",
        xl: "0 2px 4px rgba(31, 26, 23, 0.06), 0 22px 48px -16px rgba(31, 26, 23, 0.28)",
        "2xl": "0 2px 4px rgba(31, 26, 23, 0.06), 0 28px 60px -20px rgba(31, 26, 23, 0.32)",
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.16, 1, 0.3, 1)",
        "in-out": "cubic-bezier(0.65, 0, 0.35, 1)",
        spring: "cubic-bezier(0.34, 1.4, 0.64, 1)",
      },
      transitionDuration: {
        fast: "140ms",
        base: "220ms",
        slow: "420ms",
      },
    },
  },
  plugins: [require("@tailwindcss/forms"), require("@tailwindcss/container-queries")],
} satisfies Config;
