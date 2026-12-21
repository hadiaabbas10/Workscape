import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**"] },
  js.configs.recommended,
  tseslint.configs.recommended,
  { files: ["src/**/*.ts"], rules: { "no-undef": "off" } },
  {
    files: ["test/**/*.cjs"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
    languageOptions: {
      globals: {
        require: "readonly",
        process: "readonly",
        console: "readonly",
        fetch: "readonly",
      },
    },
  },
);
