import eslint from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["dist/**", "coverage/**"] },
  eslint.configs.recommended,
  {
    files: ["src/**/*.js", "tests/**/*.js"],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    files: ["scripts/**/*.mjs", "*.config.js"],
    languageOptions: { globals: globals.node },
  },
];
