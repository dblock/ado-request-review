import markdown from "@eslint/markdown";
import links from "eslint-plugin-markdown-links";
import unlinked from "eslint-plugin-markdown-links-unlinked";
import preferences from "eslint-plugin-markdown-preferences";
import paragraph from "eslint-plugin-markdown-preferences-paragraph";
import proseSpellcheck from "eslint-plugin-prose-spellcheck";

export default [
  { ignores: ["node_modules/**", "coverage/**", "dist/**", "out/**"] },
  {
    files: ["**/*.md"],
    plugins: {
      markdown,
      "markdown-links": links,
      "markdown-links-unlinked": unlinked,
      "markdown-preferences": preferences,
      paragraph,
      "prose-spellcheck": proseSpellcheck,
    },
    language: "markdown/gfm",
    rules: {
      ...markdown.configs.recommended[0].rules,
      "markdown/no-duplicate-headings": "error",
      "markdown/no-bare-urls": "error",
      "markdown-preferences/no-heading-trailing-punctuation": "error",
      "markdown-preferences/heading-casing": ["error", {
        style: "Title Case",
        preserveWords: [...preferences.resources.defaultPreserveWords, "ado-rerequest-review", "Non-Goals", "Re-Request", "Re-Requesting"],
      }],
      "paragraph/wrap": ["error", { width: "nowrap" }],
      "prose-spellcheck/spellcheck": ["error", {
        dictionaries: ["@cspell/dict-en_us", "@cspell/dict-software-terms", "./.spellcheck.txt"],
        baseDir: import.meta.dirname,
      }],
      "markdown-links/no-missing-path": "error",
      "markdown-links/no-missing-fragments": "error",
      // Agents open AGENTS.md directly, so it is a root like README.
      "markdown-links-unlinked/no-unlinked-pages": ["error", { roots: ["README.md", "AGENTS.md"] }],
    },
  },
];
