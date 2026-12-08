import js from "@eslint/js";
import yml from "eslint-plugin-yml";
import globals from "globals";

export default [
  { ignores: ["coverage/**", "dist/**", "out/**"] },
  { ...js.configs.recommended, files: ["**/*.js"] },
  { files: ["src/**/*.js"], languageOptions: { globals: globals.browser } },
  { files: ["bench/**/*.js", "scripts/**/*.js", "test/**/*.js", "*.js"], languageOptions: { globals: globals.node } },
  ...yml.configs["flat/recommended"],
];
