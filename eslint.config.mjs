import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import boundaries from "eslint-plugin-boundaries";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  // Fronteras entre módulos (CLAUDE.md, regla 3): el core nunca conoce los add-ons.
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { boundaries },
    settings: {
      "import/resolver": { typescript: { alwaysTryTypes: true } },
      "boundaries/elements": [
        { type: "core", pattern: "src/modules/core/*", capture: ["module"] },
        { type: "addons", pattern: "src/modules/addons/*", capture: ["module"] },
        { type: "platform", pattern: "src/modules/platform/*", capture: ["module"] },
      ],
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "allow",
          policies: [
            {
              from: { element: { type: "core" } },
              disallow: { to: { element: { type: "addons" } } },
              message: "El core no puede importar módulos extra (addons). Comunicalos con domain_events.",
            },
            {
              from: { element: { type: "platform" } },
              disallow: { to: { element: { types: ["core", "addons"] } } },
              message: "platform no depende de core ni de addons.",
            },
          ],
        },
      ],
    },
  },

  // La clave secreta de Supabase solo existe en el cliente admin (servidor).
  {
    files: ["src/**/*.{ts,tsx}"],
    // Única excepción: archivos *.server.ts (server-only) que necesitan la clave secreta (p. ej. invitar por correo).
    ignores: ["src/lib/supabase/admin.ts", "src/**/*.server.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "MemberExpression[property.name=/SUPABASE_SECRET_KEY|SERVICE_ROLE/]",
          message: "La clave secreta de Supabase solo se usa en src/lib/supabase/admin.ts.",
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "@/lib/supabase/admin", message: "Saltea RLS. Solo en código de servidor sin usuario (crons, backoffice)." },
          ],
        },
      ],
    },
  },

  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "docs/design/**", "Stitch/**", "playwright-report/**", "test-results/**"]),
]);

export default eslintConfig;
