import { builtinModules } from 'node:module'
import { defineConfig } from 'vite'

// Eklenti sürecinin paketi: tek CommonJS dosyası; 'vscode' ve Node modülleri dışarıda kalır.
// Playground'un src/lib kodu (akış ayrıştırıcı, parametreler, hata metinleri) pakete katılır.
export default defineConfig({
  build: {
    ssr: 'src/extension.ts',
    outDir: 'dist',
    emptyOutDir: true,
    target: 'node20',
    minify: false,
    rollupOptions: {
      external: ['vscode', ...builtinModules, ...builtinModules.map((m) => `node:${m}`)],
      output: { format: 'cjs', entryFileNames: 'extension.cjs' },
    },
  },
  ssr: { noExternal: true },
})
