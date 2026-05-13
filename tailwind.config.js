/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      keyframes: {
        marquee: {
          "0%": { transform: "translateX(100%)" },
          "100%": { transform: "translateX(-100%)" }
        }
      },
      animation: {
        marquee: "marquee 40s linear infinite"
      }
    }
  },
  content: ["./src/**/*.{tsx,html}"],
  darkMode: "media",
  prefix: "plasmo-"
}
