import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
    ...nextVitals,
    ...nextTs,
    globalIgnores(['.next/**', 'out/**', 'build/**', 'coverage/**', 'public/**', 'next-env.d.ts']),
    {
        // Pre-existing style rules. Reported as warnings so they stay visible without blocking CI.
        rules: {
            'react/no-unescaped-entities': 'off',
            '@typescript-eslint/no-explicit-any': 'warn',
            '@typescript-eslint/no-unused-vars': 'warn',
        },
    },
    {
        // scripts/ are plain Node CommonJS files.
        files: ['scripts/**/*.js'],
        rules: { '@typescript-eslint/no-require-imports': 'off' },
    },
]);
