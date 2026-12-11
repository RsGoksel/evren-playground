// VS Code eklentisinin paneli (extension/media/bridge.js) bu nesneyi tanımlar; tarayıcıda yoktur.
interface Window {
  evrenVscode?: {
    /** Kodu VS Code'da son açık dosyaya ekler. */
    insert(code: string, language?: string): void
  }
}
