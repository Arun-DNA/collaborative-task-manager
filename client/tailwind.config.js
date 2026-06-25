export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        ink: "#17202A",
        mint: "#2FBF71",
        coral: "#F06C5B",
        amber: "#F4B942",
      },
      boxShadow: {
        soft: "0 16px 50px rgba(15, 23, 42, 0.10)",
      },
    },
  },
  plugins: [],
};
