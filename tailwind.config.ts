import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: "#0B1A38", 2: "#13284F", 3: "#1B335E" },
        brand: { DEFAULT: "#2E6BFF", deep: "#1E50C8" },
        teal: { DEFAULT: "#12C58E", deep: "#0E9E70", bg: "#E4F7EF" },
        gold: "#F4B740",
        ink: "#16203A",
        slate2: "#5C6885",
        cloud: "#F2F6FC",
        line: "#D2DEF2",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Segoe UI", "system-ui", "sans-serif"],
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        pulse2: {
          "0%,100%": { opacity: "1" },
          "50%": { opacity: "0.4" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.35s ease-out both",
        pulse2: "pulse2 1.2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
