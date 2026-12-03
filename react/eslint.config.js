import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  // src/ é todo TypeScript: bloco próprio, separado do de JS acima (só eslint.config.js e vite.config.js).
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      ...tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    // `projectService`: lint ciente de tipo, para as regras que enxergam o valor real (ex.: `no-floating-promises`). Exceções
    // com `eslint-disable` comentado; ver DOCUMENTACAO_LINT.md.
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'error',
      // Handler assíncrono em atributo JSX (onClick, onSubmit) é permitido: o React ignora o retorno.
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-base-to-string': 'error',
      '@typescript-eslint/restrict-template-expressions': 'error',
      '@typescript-eslint/no-unsafe-argument': 'error',
      '@typescript-eslint/no-unnecessary-condition': 'error',
    },
  },
  // O Campo de Testes usa o sistema; o sistema nunca importa o Campo de Testes (a única porta é o glob de
  // src/services/router/campo-testes-opcional.ts). Apagar src/30-campo-testes/ não pode quebrar o build.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/30-campo-testes/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/30-campo-testes/**'],
              message: 'O sistema não depende do Campo de Testes: use campo-testes-opcional.ts.',
            },
          ],
        },
      ],
    },
  },
])
