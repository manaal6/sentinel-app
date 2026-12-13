/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 700: "#1E3350", 800: "#16263D", 900: "#0F1B2D" },
        teal: { 100: "#D6F5F1", 500: "#19C3B1", 600: "#12A093" },
        ink: { 400: "#7C8AA3", 600: "#46536B", 900: "#0B1220" },
        ok: "#1F9D55",
        warn: "#D98A00",
        alarm: "#E0362B",
        offline: "#7C8AA3",
        bg: "var(--bg)",
        surface: "var(--surface)",
        raised: "var(--raised)",
        line: "var(--line)",
        text: "var(--text)",
        muted: "var(--muted)",
        subtle: "var(--subtle)",
      },
      fontFamily: {
        sans: ["Inter Variable", "Inter", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: {
        sm: "6px",
        md: "8px",
        lg: "12px",
      },
      boxShadow: {
        drawer: "0 24px 64px -24px rgba(11,18,32,.45)",
      },
      transitionTimingFunction: {
        sentinel: "cubic-bezier(.2,.8,.2,1)",
      },
      keyframes: {
        "banner-in": {
          from: { opacity: "0", transform: "translateY(-12px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "drawer-in": {
          from: { opacity: "0", transform: "translateX(24px)" },
          to: { opacity: "1", transform: "translateX(0)" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "pop-in": {
          from: { opacity: "0", transform: "translateY(6px) scale(.98)" },
          to: { opacity: "1", transform: "translateY(0) scale(1)" },
        },
      },
      animation: {
        "banner-in": "banner-in 180ms cubic-bezier(.2,.8,.2,1) both",
        "drawer-in": "drawer-in 240ms cubic-bezier(.2,.8,.2,1) both",
        "fade-in": "fade-in 180ms cubic-bezier(.2,.8,.2,1) both",
        "pop-in": "pop-in 180ms cubic-bezier(.2,.8,.2,1) both",
      },
    },
  },
  plugins: [],
};
