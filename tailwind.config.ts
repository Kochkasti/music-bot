import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#050510",
        surface: "rgba(20, 20, 35, 0.55)",
        border: "rgba(255, 255, 255, 0.08)",
        "text-primary": "#ffffff",
        "text-secondary": "#b8b8c8",
        "text-muted": "#6a6a7c",
        accent: {
          purple: "#8b5cf6",
          blue: "#3b82f6",
          indigo: "#6366f1",
        },
      },
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "Helvetica", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
