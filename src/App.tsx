import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CodeDialog } from './components/CodeDialog'
import { Composer } from './components/Composer'
import { ChatHeader } from './components/ChatHeader'
import { KeyGate } from './components/KeyGate'
import { SettingsPanel } from './components/SettingsPanel'
import { Sidebar } from './components/Sidebar'
import { TermsDialog } from './components/TermsDialog'
import { TopBar } from './components/TopBar'
import { Transcript } from './components/Transcript'
import { EvrenError, getQuota, getTermsStatus, listModels, streamChat } from './lib/evren'
import { buildChatBody, contextBreakdown, defaultSettings, isChatModel, paramWarnings, parseEffortError } from './lib/params'
import { deleteImages, loadAllImages, putImages } from './lib/imageStore'
import * as store from './lib/storage'
import type { Chat, ChatMessage, EvrenModel, MessageStats, Quota, RateHeaders, Settings, Usage } from './lib/types'

const uid = () => crypto.randomUUID()

/**
 * Seçili model görsel almıyorsa önerilecek modeller, sırayla. 29.11.2026 Arapça ayet görseli denemesi:
 * gemma 23 sn doğru, deepseek 39 sn doğru, qwen3.8 64 sn doğru, qwen3-vl 183 sn yanlış sure ve meal.
 */
const VISION_PREFERENCE = ['gemma-4-31b', 'deepseek-v4.1-flash', 'qwen3.8-flash-next', 'qwen3-vl-30b']

function titleFrom(text: string): string {
  const line = text.split('\n')[0].trim()
  if (!line) return 'Görsel sorusu'
  return line.length > 48 ? `${line.slice(0, 47)}…` : line
}

function definedOnly<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>
}

export default function App() {
  const [apiKey, setApiKey] = useState<string | null>(store.loadKey)
  const [gateNotice, setGateNotice] = useState<string | null>(null)
  const [models, setModels] = useState<EvrenModel[]>([])
  const [chats, setChats] = useState<Chat[]>(store.loadChats)
  const [activeId, setActiveId] = useState<string | null>(store.loadActiveChatId)
  const [newSettings, setNewSettings] = useState<Settings>(() => store.loadDefaults() ?? defaultSettings())
  const [draft, setDraft] = useState('')
  const [quota, setQuota] = useState<Quota | null>(null)
  const [rate, setRate] = useState<RateHeaders>({})
  const [learnedEffort, setLearnedEffort] = useState(store.loadLearnedEffort)
  const [theme, setTheme] = useState(store.loadTheme)
  const [showTerms, setShowTerms] = useState(false)
  const [showCode, setShowCode] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [busyChatId, setBusyChatId] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const active = chats.find((c) => c.id === activeId) ?? null
  const settings = active?.settings ?? newSettings
  const messages = useMemo(() => active?.messages ?? [], [active])
  const model = models.find((m) => m.id === settings.model)

  // ——— Görseller IndexedDB'den geri yüklenir (localStorage'da yalnız sayıları durur) ———
  useEffect(() => {
    let cancelled = false
    loadAllImages().then((stored) => {
      if (cancelled || !stored.size) return
      setChats((cs) =>
        cs.map((c) =>
          c.messages.some((m) => stored.has(m.id) && !m.images)
            ? { ...c, messages: c.messages.map((m) => (stored.has(m.id) && !m.images ? { ...m, images: stored.get(m.id) } : m)) }
            : c,
        ),
      )
    })
    return () => {
      cancelled = true
    }
  }, [])

  // ——— Tema ———
  useEffect(() => {
    const root = document.documentElement
    if (theme === 'system') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', theme)
    store.saveTheme(theme)
  }, [theme])

  // ——— Kalıcılık (akış sırasında her karede yazmamak için geciktirilir) ———
  useEffect(() => {
    const t = setTimeout(() => store.saveChats(chats), 400)
    return () => clearTimeout(t)
  }, [chats])
  useEffect(() => store.saveActiveChatId(activeId), [activeId])

  const forgetKey = useCallback((notice: string | null = null) => {
    abortRef.current?.abort()
    store.saveKey(null, false)
    setApiKey(null)
    setModels([])
    setQuota(null)
    setRate({})
    setGateNotice(notice)
  }, [])

  // ——— Modeller ve şart durumu ———
  useEffect(() => {
    if (!apiKey) return
    let cancelled = false
    listModels(apiKey)
      .then((ms) => !cancelled && setModels(ms))
      .catch((e: unknown) => {
        if (cancelled) return
        if (e instanceof EvrenError && e.status === 401) forgetKey('Kayıtlı anahtar artık geçerli değil. Yeni bir anahtar girin.')
        else if (e instanceof EvrenError && e.termsRequired) setShowTerms(true)
      })
    getTermsStatus(apiKey)
      .then((s) => !cancelled && !s.accepted && setShowTerms(true))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [apiKey, forgetKey])

  // ——— Kota ———
  const refreshQuota = useCallback(
    (modelId: string) => {
      if (apiKey) getQuota(apiKey, modelId).then(setQuota).catch(() => {})
    },
    [apiKey],
  )
  useEffect(() => {
    refreshQuota(settings.model)
    const t = setInterval(() => document.visibilityState === 'visible' && refreshQuota(settings.model), 60_000)
    return () => clearInterval(t)
  }, [refreshQuota, settings.model])

  // ——— Ayarlar ———
  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      const next = { ...settings, ...patch }
      if (patch.model && patch.model !== settings.model) {
        const cap = models.find((m) => m.id === patch.model)?.default_max_output_tokens
        if (cap && next.maxTokens > cap) next.maxTokens = cap
      }
      if (active) setChats((cs) => cs.map((c) => (c.id === active.id ? { ...c, settings: next } : c)))
      else setNewSettings(next)
      store.saveDefaults(next)
    },
    [settings, models, active],
  )

  // Seçili model katalogda yoksa (ilk açılış ya da kaldırılan model) uygun bir modele geç.
  useEffect(() => {
    const chatModels = models.filter(isChatModel)
    if (!chatModels.length || chatModels.some((m) => m.id === settings.model)) return
    const fallback = chatModels.find((m) => m.id === 'glm-5.3') ?? chatModels[0]
    updateSettings({ model: fallback.id, effort: null })
  }, [models, settings.model, updateSettings])

  // ——— Mesajlaşma ———
  const patchMessage = (chatId: string, msgId: string, patch: Partial<ChatMessage>) =>
    setChats((cs) =>
      cs.map((c) => (c.id !== chatId ? c : { ...c, updatedAt: Date.now(), messages: c.messages.map((m) => (m.id === msgId ? { ...m, ...patch } : m)) })),
    )

  function describeError(err: unknown, runSettings: Settings): string {
    if (!(err instanceof EvrenError)) return "EVREN'e ulaşılamadı. İnternet bağlantınızı ve yerel sunucunun çalıştığını kontrol edin."
    if (err.termsRequired) {
      setShowTerms(true)
      return 'EVREN kullanım şartları kabul edilmeden yanıt vermiyor. Açılan pencereden kabul edip yeniden üretin.'
    }
    if (err.status === 401) return 'Anahtar reddedildi. Sağ üstteki anahtar düğmesiyle yeni bir anahtar girin.'
    if (err.status === 400) {
      const values = parseEffortError(err.message)
      if (values) {
        const next = { ...learnedEffort, [runSettings.model]: values }
        setLearnedEffort(next)
        store.saveLearnedEffort(next)
        return `Bu model yalnız şu efor değerlerini kabul ediyor: ${values.join(', ')}. Liste güncellendi; yeniden üretin.`
      }
      return `İstek reddedildi: ${err.message}`
    }
    if (err.status === 429) return `Kota ya da hız sınırına ulaşıldı: ${err.message}`
    if (err.status === 503) return `EVREN şu an dolu: ${err.message} Birazdan yeniden deneyin.`
    return `${err.message} (HTTP ${err.status}${err.requestId ? `, istek kimliği ${err.requestId}` : ''})`
  }

  async function run(chatId: string, history: ChatMessage[], runSettings: Settings) {
    if (!apiKey) return
    const assistant: ChatMessage = { id: uid(), role: 'assistant', content: '', pending: true, stats: { ms: 0, model: runSettings.model } }
    setChats((cs) => cs.map((c) => (c.id === chatId ? { ...c, updatedAt: Date.now(), messages: [...history, assistant] } : c)))

    const runModel = models.find((m) => m.id === runSettings.model)
    const body = buildChatBody(runSettings, runModel, history, { learnedEffort })
    const controller = new AbortController()
    abortRef.current = controller
    setBusyChatId(chatId)

    const t0 = performance.now()
    let tFirst: number | undefined
    let content = ''
    let reasoning = ''
    let usage: Usage | undefined
    let finish: string | null = null
    let headers: RateHeaders = {}
    let frame = 0
    const flush = () => {
      frame = 0
      patchMessage(chatId, assistant.id, { content, reasoning })
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(flush)
    }
    const stats = (): MessageStats => {
      const end = performance.now()
      const genSeconds = tFirst ? (end - tFirst) / 1000 : 0
      const completion = usage?.completion_tokens
      return {
        model: runSettings.model,
        ms: end - t0,
        ttftMs: tFirst ? tFirst - t0 : undefined,
        promptTokens: usage?.prompt_tokens,
        completionTokens: completion,
        reasoningTokens: usage?.completion_tokens_details?.reasoning_tokens,
        cachedTokens: usage?.prompt_tokens_details?.cached_tokens,
        tokensPerSec: completion && genSeconds > 0.05 ? completion / genSeconds : undefined,
        routedModel: headers.routedModel,
        finishReason: finish,
        creditsCharged: usage?.evren?.credits_charged_cr,
        requestId: headers.requestId,
      }
    }

    try {
      await streamChat(
        apiKey,
        body,
        {
          onHeaders: (h) => {
            headers = h
            setRate((r) => ({ ...r, ...definedOnly(h) }))
          },
          onContent: (t) => {
            tFirst ??= performance.now()
            content += t
            schedule()
          },
          onReasoning: (t) => {
            tFirst ??= performance.now()
            reasoning += t
            schedule()
          },
          onUsage: (u) => {
            usage = u
          },
          onFinish: (r) => {
            finish = r
          },
        },
        controller.signal,
      )
      cancelAnimationFrame(frame)
      patchMessage(chatId, assistant.id, { content, reasoning, pending: false, stats: stats() })
    } catch (err) {
      cancelAnimationFrame(frame)
      if (controller.signal.aborted) {
        finish = 'stopped'
        patchMessage(chatId, assistant.id, { content, reasoning, pending: false, stats: stats() })
      } else {
        patchMessage(chatId, assistant.id, { content, reasoning, pending: false, stats: undefined, error: describeError(err, runSettings) })
      }
    } finally {
      abortRef.current = null
      setBusyChatId(null)
      refreshQuota(runSettings.model)
    }
  }

  function send(text: string, images: string[]) {
    if (!apiKey || busyChatId) return
    const user: ChatMessage = { id: uid(), role: 'user', content: text, images: images.length ? images : undefined }
    if (images.length) void putImages(user.id, images)
    let chat = active
    if (!chat) {
      const created: Chat = { id: uid(), title: titleFrom(text), createdAt: Date.now(), updatedAt: Date.now(), messages: [], settings }
      setChats((cs) => [created, ...cs])
      setActiveId(created.id)
      chat = created
    }
    setDraft('')
    void run(chat.id, [...chat.messages, user], chat.settings)
  }

  function regenerate() {
    if (!active || busyChatId) return
    let cut = active.messages.length
    while (cut > 0 && active.messages[cut - 1].role === 'assistant') cut--
    if (cut > 0) void run(active.id, active.messages.slice(0, cut), active.settings)
  }

  function newChat() {
    setNewSettings(settings)
    setActiveId(null)
    setDraft('')
    setSidebarOpen(false)
  }

  // ——— Türetilen değerler ———
  const breakdown = useMemo(() => contextBreakdown(settings, model, messages, draft), [settings, model, messages, draft])
  const warnings = useMemo(
    () => paramWarnings(settings, model, breakdown.system + breakdown.history + breakdown.draft),
    [settings, model, breakdown],
  )
  const thinkingOn = Boolean(model?.capabilities?.thinking) && settings.thinking !== 'off'
  const codeBody = useMemo(() => {
    if (!showCode) return null
    const sample: ChatMessage[] = draft.trim()
      ? [...messages, { id: 'taslak', role: 'user', content: draft.trim() }]
      : messages.length
        ? messages
        : [{ id: 'ornek', role: 'user', content: 'Merhaba!' }]
    return buildChatBody(settings, model, sample, { stream: false, learnedEffort })
  }, [showCode, draft, messages, settings, model, learnedEffort])
  const visionModels = useMemo(() => {
    const ids = models.filter((m) => isChatModel(m) && m.capabilities?.vision).map((m) => m.id)
    return [...VISION_PREFERENCE.filter((id) => ids.includes(id)), ...ids.filter((id) => !VISION_PREFERENCE.includes(id))]
  }, [models])

  if (!apiKey) {
    return (
      <KeyGate
        notice={gateNotice}
        onConnect={(key, remember, ms) => {
          store.saveKey(key, remember)
          setApiKey(key)
          if (ms.length) setModels(ms)
          setGateNotice(null)
        }}
      />
    )
  }

  const busy = busyChatId !== null
  return (
    <div className="app">
      <TopBar
        quota={quota}
        rate={rate}
        theme={theme}
        onTheme={setTheme}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        onToggleSettings={() => setSettingsOpen((o) => !o)}
        onForgetKey={() => forgetKey()}
      />
      <Sidebar
        chats={chats}
        activeId={activeId}
        open={sidebarOpen}
        onNew={newChat}
        onSelect={(id) => {
          setActiveId(id)
          setSidebarOpen(false)
        }}
        onDelete={(id) => {
          void deleteImages(chats.find((c) => c.id === id)?.messages.map((m) => m.id) ?? [])
          setChats((cs) => cs.filter((c) => c.id !== id))
          if (activeId === id) setActiveId(null)
        }}
      />
      <main className="main">
        <ChatHeader title={active?.title ?? 'Yeni sohbet'} breakdown={breakdown} thinking={thinkingOn} />
        <Transcript messages={messages} busy={busy} onRegenerate={regenerate} onStarter={setDraft} />
        <Composer
          draft={draft}
          onDraft={setDraft}
          busy={busy}
          modelId={settings.model}
          vision={Boolean(model?.capabilities?.vision)}
          maxImages={model?.capabilities?.max_images_per_request ?? 4}
          visionModels={visionModels}
          onSwitchModel={(id) => updateSettings({ model: id, effort: null })}
          onSend={send}
          onStop={() => abortRef.current?.abort()}
        />
      </main>
      <SettingsPanel
        models={models}
        settings={settings}
        learnedEffort={learnedEffort}
        warnings={warnings}
        open={settingsOpen}
        onChange={updateSettings}
        onShowCode={() => setShowCode(true)}
        onReset={() => updateSettings({ ...defaultSettings(settings.model) })}
        onClose={() => setSettingsOpen(false)}
      />
      <div
        className="scrim"
        data-open={sidebarOpen || settingsOpen}
        onClick={() => {
          setSidebarOpen(false)
          setSettingsOpen(false)
        }}
      />
      {showTerms && (
        <TermsDialog
          apiKey={apiKey}
          onAccepted={() => {
            setShowTerms(false)
            listModels(apiKey).then(setModels).catch(() => {})
          }}
          onClose={() => setShowTerms(false)}
        />
      )}
      {showCode && codeBody && <CodeDialog body={codeBody} onClose={() => setShowCode(false)} />}
    </div>
  )
}
