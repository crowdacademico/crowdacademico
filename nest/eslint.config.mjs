// @ts-check
import eslint from '@eslint/js';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    // db.types.generated.ts: saída do kysely-codegen, regerada, nunca editada à mão.
    ignores: ['eslint.config.mjs', 'src/commons/database/db.types.generated.ts'],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  eslintPluginPrettierRecommended,
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
      sourceType: 'commonjs',
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      // Erro, não aviso: um floating promise ou argumento sem tipo novo quebra o build. Mesma severidade do react/.
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-unsafe-argument': 'error',
      // Exceção só onde o tipo da biblioteca mente (ex.: `ClsService.get<T>()`), com `eslint-disable-next-line`
      // comentado. Ver DOCUMENTACAO_LINT.md.
      '@typescript-eslint/no-unnecessary-condition': 'error',
      "prettier/prettier": ["error", { endOfLine: "auto" }],
    },
  },
  {
    // FRONTEIRA DO PROVEDOR: o nome do gateway e o formato do JSON dele existem SÓ dentro de
    // src/23-pagamento/adapters/asaas. Fora dali, nada importa de lá nem escreve o nome numa string (o resto do sistema fala
    // com as portas, nunca com o provedor). Única exceção: pagamento.module.ts, que escolhe o adapter pela variável
    // PAYMENT_PROVIDER. Trocar de gateway = criar outra pasta de adapter e um case novo ali. Comentários não contam.
    files: ['src/**/*.ts'],
    ignores: [
      'src/23-pagamento/adapters/asaas/**',
      'src/23-pagamento/pagamento.module.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/adapters/asaas/**', '**/adapters/asaas'],
              message:
                'Só 23-pagamento/adapters/asaas e pagamento.module.ts podem importar o adapter do provedor. Use as portas (COBRANCA_GATEWAY, REPASSE_GATEWAY, WEBHOOK_VERIFIER).',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/asaas/i]',
          message:
            'O nome do provedor de pagamento só pode aparecer dentro de 23-pagamento/adapters/asaas.',
        },
        {
          selector: 'TemplateElement[value.raw=/asaas/i]',
          message:
            'O nome do provedor de pagamento só pode aparecer dentro de 23-pagamento/adapters/asaas.',
        },
      ],
    },
  },
  // O Campo de Testes (src/30-campo-testes/) usa o sistema; o sistema nunca importa dele. A única porta é o
  // app.module.ts, que só o carrega fora de produção. Mesma regra do react/. Usa a versão do typescript-eslint da
  // regra, e não a no-restricted-imports padrão, de propósito: a padrão já guarda a fronteira do provedor (acima), e
  // dois blocos ligando a MESMA regra nos mesmos arquivos fazem o último apagar o primeiro.
  {
    files: ['src/**/*.ts'],
    ignores: ['src/30-campo-testes/**', 'src/app/app.module.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/30-campo-testes/**'],
              message: 'O sistema não depende do Campo de Testes: a única porta é o app.module.ts.',
            },
          ],
        },
      ],
    },
  },
);
