import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'

export default defineConfig([
  ...nextVitals,
  {
    // New React Compiler rules that arrived with eslint-config-next 16. They
    // flag patterns already in the code (not bugs from the upgrade), so they
    // warn for now instead of failing `npm run lint`.
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/purity': 'warn',
    },
  },
  globalIgnores([
    '.next/**',
    '.netlify/**',
    'node_modules/**',
    'out/**',
    'build/**',
    'public/**',
    'next-env.d.ts',
  ]),
])
