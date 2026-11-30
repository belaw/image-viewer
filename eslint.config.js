import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";

export default defineConfig([
    globalIgnores(["node_modules/"]),
    js.configs.recommended,
    {
        linterOptions: { reportUnusedDisableDirectives: "error" },
        rules: {
            "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
            "prefer-const": "error",
            "no-var": "error",
            eqeqeq: ["error", "always"],
        },
    },
    {
        files: ["src/**/*.js"],
        languageOptions: { globals: globals.browser },
    },
    {
        files: ["electron/**/*.js", "test/**/*.js", "*.config.js"],
        languageOptions: { globals: globals.node },
    },
    {
        files: ["browser-extension/**/*.js"],
        languageOptions: {
            sourceType: "script",
            globals: { ...globals.serviceworker, ...globals.webextensions },
        },
    },
    prettier,
]);
