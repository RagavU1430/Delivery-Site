import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#FAF7F2",
        foreground: "#1F1F1F",
        muted: "#6B6B6B",
        border: "#E7E1D8",
        accent: {
          DEFAULT: "#B5573A",
          hover: "#9E492F",
        },
        error: "#C0392B",
        success: "#2E7D32",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        serif: ["var(--font-fraunces)", "Georgia", "serif"],
      },
      borderRadius: {
        DEFAULT: "12px",
        xl: "12px",
      },
    },
  },
  plugins: [],
};

export default config;
