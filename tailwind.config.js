/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      keyframes: {
        marquee: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" }
        }
      },
      animation: {
        marquee: "marquee 20s linear"
      }
    }
  },
  content: ["./src/**/*.{tsx,html}"],
  darkMode: "media",
  prefix: "plasmo-"
}
