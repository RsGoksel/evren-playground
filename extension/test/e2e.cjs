// Gerçek VS Code içinde uçtan uca deneme: eklenti etkinleşir, modeller VS Code dil modeli API'sinde
// görünür, metin ve araç çağrısı yanıtları akar, Playground paneli açılır. Sonuç EVREN_TEST_OUT dosyasına yazılır.
const vscode = require('vscode')
const fs = require('node:fs')

async function collect(response) {
  let text = ''
  const calls = []
  for await (const part of response.stream) {
    if (part instanceof vscode.LanguageModelTextPart) text += part.value
    else if (part instanceof vscode.LanguageModelToolCallPart) calls.push({ name: part.name, input: part.input })
  }
  return { text: text.trim(), calls }
}

exports.run = async () => {
  const out = {}
  const token = new vscode.CancellationTokenSource().token
  try {
    const ext = vscode.extensions.getExtension('KadirGkselGndz.evren-playground')
    await ext.activate()
    const cmds = await vscode.commands.getCommands(true)
    out.commands = cmds.filter((c) => c.startsWith('evrenPlayground.'))
    const models = await vscode.lm.selectChatModels({ vendor: 'evren-playground' })
    out.models = models.map((m) => `${m.id} (girdi ${m.maxInputTokens})`)
    const m = models.find((x) => x.id === 'deepseek-v4.1-flash')
    if (m) {
      const t0 = Date.now()
      out.text = await collect(await m.sendRequest([vscode.LanguageModelChatMessage.User("Türkiye'nin başkenti neresi? Tek kelime.")], {}, token))
      out.textMs = Date.now() - t0
      out.tool = await collect(
        await m.sendRequest(
          [vscode.LanguageModelChatMessage.User("Ankara'da hava nasıl? hava_durumu aracını kullan.")],
          {
            tools: [{ name: 'hava_durumu', description: 'Bir şehrin hava durumunu getirir', inputSchema: { type: 'object', properties: { sehir: { type: 'string' } }, required: ['sehir'] } }],
            toolMode: vscode.LanguageModelChatToolMode.Required,
          },
          token,
        ),
      )
      out.tokenCount = await m.countTokens('Merhaba dünya, bu bir denemedir.')
    }
    const doc = await vscode.workspace.openTextDocument({ content: 'x = 1\n', language: 'python' })
    await vscode.window.showTextDocument(doc)
    await vscode.commands.executeCommand('evrenPlayground.openPlayground')
    // Arayüz yüklenip ilk isteklerini (modeller, kota, şartlar) köprüden geçirsin.
    await new Promise((r) => setTimeout(r, 8000))
    out.panelOpen = vscode.window.tabGroups.all.flatMap((g) => g.tabs).some((t) => t.label === 'EVREN Playground')
    const stored = ext.exports.webStorage()
    out.storageKeys = Object.keys(stored).sort()
    out.keyMirrored = 'evren-pg:key' in stored
    out.inserted = await ext.exports.insertCode('print("eklendi")\n')
    out.docText = doc.getText()
    // Sekme açıkken sağ üstteki simge yeni sekme açar (Claude Code gibi).
    await vscode.commands.executeCommand('evrenPlayground.newPlayground')
    await new Promise((r) => setTimeout(r, 3000))
    out.playgroundTabs = vscode.window.tabGroups.all.flatMap((g) => g.tabs).map((t) => t.label).filter((l) => l.startsWith('EVREN Playground'))
    out.ok = true
  } catch (err) {
    out.error = String(err && err.stack ? err.stack : err)
  }
  fs.writeFileSync(process.env.EVREN_TEST_OUT, JSON.stringify(out, null, 2))
}
