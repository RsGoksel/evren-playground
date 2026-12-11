import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CodeDialog } from './components/CodeDialog'
import { CompareView, type ComparePrompt } from './components/CompareView'
import { Composer, type ComposerAction, type SlashCommand } from './components/Composer'
import { ChatHeader } from './components/ChatHeader'
import { KeyGate } from './components/KeyGate'
import type { ToolResult } from './components/MessageParts'
import { PrePromptDialog } from './components/PrePromptDialog'
import { SettingsPanel } from './components/SettingsPanel'
import { Sidebar } from './components/Sidebar'
import { StudioView } from './components/StudioView'
import { TermsDialog } from './components/TermsDialog'
import { TopBar } from './components/TopBar'
import { Transcript } from './components/Transcript'
import { useTokenCount } from './hooks/useTokenCount'
import { applyCompaction, canCompact, compactInstruction, compactSettings, undoCompaction } from './lib/compact'
import { reconcileColumns } from './lib/compare'
import { addSpend, calibrateScale, chatCost, estimateCost, fmtCR, loadPriceScale, priceInfo, pricedModel, savePriceScale, spentToday } from './lib/cost'
import { serviceErrorText } from './lib/errors'
import { EvrenError, getQuota, getTermsStatus, listModels } from './lib/evren'
import { chatToMarkdown, downloadText, exportFileName, exportJson, parseImport, withFreshIds } from './lib/exporter'
import { fmtInt, fmtTokens, fmtUntil } from './lib/format'
import { deleteImages, loadAllImages, putImages } from './lib/imageStore'
import {
  buildChatBody,
  contextBreakdown,
  defaultSettings,
  isChatModel,
  maxOutputFor,
  mergeModels,
  paramWarnings,
  parseEffortError,
  requestParts,
  withPrePrompt,
} from './lib/params'
import { runCompletion, snapshotPatch } from './lib/runner'
import * as store from './lib/storage'
import type { AttachedFile, Chat, ChatMessage, EvrenModel, MessageStats, Quota, RateHeaders, Settings, View } from './lib/types'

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
  const [view, setView] = useState<View>('chat')
  const [compareColumns, setCompareColumns] = useState(store.loadCompareColumns)
  const [compareSettings, setCompareSettings] = useState<Settings>(() => store.loadCompareSettings() ?? store.loadDefaults() ?? defaultSettings())
  const [priceScale, setPriceScale] = useState(loadPriceScale)
  const [spent, setSpent] = useState(() => spentToday())
  const [toast, setToast] = useState<string | null>(null)
  const [showTerms, setShowTerms] = useState(false)
  const [showCode, setShowCode] = useState(false)
  const [prePrompt, setPrePrompt] = useState(store.loadPrePrompt)
  const [showPrePrompt, setShowPrePrompt] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(store.loadSidebarCollapsed)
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
  useEffect(() => store.saveLearnedEffort(learnedEffort), [learnedEffort])
  useEffect(() => store.saveCompareColumns(compareColumns), [compareColumns])
  useEffect(() => store.saveCompareSettings(compareSettings), [compareSettings])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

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

  // Katalogda olmayan karşılaştırma modelleri uygun modellerle değiştirilir.
  useEffect(() => {
    const ids = models.filter(isChatModel).map((m) => m.id)
    setCompareColumns((cols) => reconcileColumns(cols, ids))
  }, [models])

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

  const applyHeaders = useCallback((h: RateHeaders) => setRate((r) => ({ ...r, ...definedOnly(h) })), [])

  /** Tahsil edilen krediyi günlük harcamaya yazar ve fiyat ölçeğini gerçek tahsilattan öğrenir. */
  const recordCharge = useCallback(
    (stats: MessageStats, requested: EvrenModel | undefined) => {
      if (stats.creditsRemaining !== undefined) setRate((r) => ({ ...r, creditsRemaining: stats.creditsRemaining }))
      const charged = Number(stats.creditsCharged ?? 0)
      if (!(charged > 0)) return
      addSpend(charged)
      setSpent(spentToday())
      const priced = pricedModel(models, requested, stats.routedModel)
      const scale = priced ? calibrateScale(charged, stats.promptTokens ?? 0, stats.completionTokens ?? 0, priced) : null
      if (scale !== null) {
        setPriceScale(scale)
        savePriceScale(scale)
      }
    },
    [models],
  )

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

  // ——— Hatalar ———
  function describeError(err: unknown, runSettings: Settings): string {
    if (err instanceof EvrenError && err.termsRequired) setShowTerms(true)
    if (err instanceof EvrenError && err.status === 400) {
      const values = parseEffortError(err.message)
      if (values) {
        setLearnedEffort((prev) => ({ ...prev, [runSettings.model]: values }))
        return `Bu model yalnız şu efor değerlerini kabul ediyor: ${values.join(', ')}. Liste güncellendi; yeniden deneyin.`
      }
    }
    return serviceErrorText(err)
  }

  function describeServiceError(err: unknown): string {
    if (err instanceof EvrenError && err.termsRequired) setShowTerms(true)
    return serviceErrorText(err)
  }

  // ——— Mesajlaşma ———
  const patchMessage = (chatId: string, msgId: string, patch: Partial<ChatMessage>) =>
    setChats((cs) =>
      cs.map((c) => (c.id !== chatId ? c : { ...c, updatedAt: Date.now(), messages: c.messages.map((m) => (m.id === msgId ? { ...m, ...patch } : m)) })),
    )

  async function run(chatId: string, history: ChatMessage[], runSettings: Settings) {
    if (!apiKey) return
    const assistant: ChatMessage = { id: uid(), role: 'assistant', content: '', pending: true, stats: { ms: 0, model: runSettings.model } }
    setChats((cs) => cs.map((c) => (c.id === chatId ? { ...c, updatedAt: Date.now(), messages: [...history, assistant] } : c)))

    const runModel = models.find((m) => m.id === runSettings.model)
    const body = buildChatBody(withPrePrompt(runSettings, prePrompt), runModel, history, { learnedEffort })
    const controller = new AbortController()
    abortRef.current = controller
    setBusyChatId(chatId)
    try {
      const { snapshot, stats } = await runCompletion(
        apiKey,
        body,
        runSettings.model,
        { onHeaders: applyHeaders, onUpdate: (s) => patchMessage(chatId, assistant.id, snapshotPatch(s)) },
        controller.signal,
      )
      patchMessage(chatId, assistant.id, { ...snapshotPatch(snapshot), pending: false, stats })
      recordCharge(stats, runModel)
    } catch (err) {
      patchMessage(chatId, assistant.id, { pending: false, stats: undefined, error: describeError(err, runSettings) })
    } finally {
      abortRef.current = null
      setBusyChatId(null)
      refreshQuota(runSettings.model)
    }
  }

  function send(text: string, images: string[], files: AttachedFile[] = []) {
    if (!apiKey || busyChatId) return
    const user: ChatMessage = { id: uid(), role: 'user', content: text, images: images.length ? images : undefined, files: files.length ? files : undefined }
    if (images.length) void putImages(user.id, images)
    let chat = active
    if (!chat) {
      const created: Chat = { id: uid(), title: titleFrom(text || files.map((f) => f.name).join(', ')), createdAt: Date.now(), updatedAt: Date.now(), messages: [], settings }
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

  /** Bir kullanıcı mesajını düzenler; sonrasındaki mesajlar silinir ve yanıt yeniden üretilir. */
  function editMessage(messageId: string, text: string) {
    if (!active || busyChatId) return
    const i = active.messages.findIndex((m) => m.id === messageId)
    if (i < 0) return
    void deleteImages(active.messages.slice(i + 1).map((m) => m.id))
    void run(active.id, [...active.messages.slice(0, i), { ...active.messages[i], content: text }], active.settings)
  }

  /** Kullanıcının yazdığı araç sonuçlarını ekleyip modelin yanıtı sürdürmesini ister. */
  function submitToolResults(results: ToolResult[]) {
    if (!active || busyChatId) return
    const toolMessages: ChatMessage[] = results.map((r) => ({ id: uid(), role: 'tool', content: r.content, toolCallId: r.callId, toolName: r.name }))
    void run(active.id, [...active.messages, ...toolMessages], active.settings)
  }

  /**
   * Claude Code'daki /compact gibi: konuşmayı modele özetletir. Özetten önceki mesajlar arayüzde kalır ama
   * isteğe gitmez; yerine özet sistem talimatının sonunda gider. Geri alınabilir.
   */
  async function compact(focus = '') {
    if (!apiKey || !active || busyChatId) return
    if (!canCompact(active.messages)) {
      setToast('Sıkıştırılacak kadar mesaj yok.')
      return
    }
    const last = active.messages[active.messages.length - 1]
    if (last?.role === 'assistant' && last.toolCalls?.length) {
      setToast('Önce bekleyen araç sonuçlarını girin.')
      return
    }
    const chatId = active.id
    const runModel = models.find((m) => m.id === active.settings.model)
    const runSettings = compactSettings(active.settings, runModel)
    const body = buildChatBody(runSettings, runModel, [...active.messages, { id: 'ozet-istegi', role: 'user', content: compactInstruction(focus) }], { learnedEffort })
    const summary: ChatMessage = { id: uid(), role: 'assistant', summary: true, content: '', pending: true, stats: { ms: 0, model: runSettings.model } }
    setChats((cs) => cs.map((c) => (c.id === chatId ? { ...c, messages: [...c.messages, summary] } : c)))
    const drop = () => setChats((cs) => cs.map((c) => (c.id === chatId ? { ...c, messages: c.messages.filter((m) => m.id !== summary.id) } : c)))
    const controller = new AbortController()
    abortRef.current = controller
    setBusyChatId(chatId)
    try {
      const { snapshot, stats } = await runCompletion(
        apiKey,
        body,
        runSettings.model,
        { onHeaders: applyHeaders, onUpdate: (snap) => patchMessage(chatId, summary.id, { content: snap.content }) },
        controller.signal,
      )
      recordCharge(stats, runModel)
      const text = snapshot.content.trim()
      if (stats.finishReason === 'stopped' || !text) {
        drop()
        setToast(text ? 'Sıkıştırma durduruldu; sohbet olduğu gibi kaldı.' : 'Model boş özet döndürdü; sohbet olduğu gibi kaldı.')
        return
      }
      setChats((cs) =>
        cs.map((c) =>
          c.id !== chatId
            ? c
            : { ...c, updatedAt: Date.now(), messages: applyCompaction(c.messages.map((m) => (m.id === summary.id ? { ...m, content: text, pending: false, stats } : m)), summary.id) },
        ),
      )
      setToast('Sohbet sıkıştırıldı')
    } catch (err) {
      drop()
      setToast(`Sıkıştırılamadı: ${describeError(err, runSettings)}`)
    } finally {
      abortRef.current = null
      setBusyChatId(null)
      refreshQuota(runSettings.model)
    }
  }

  function undoCompact(summaryId: string) {
    if (!active || busyChatId) return
    setChats((cs) => cs.map((c) => (c.id === active.id ? { ...c, updatedAt: Date.now(), messages: undoCompaction(c.messages, summaryId) } : c)))
    setToast('Sıkıştırma geri alındı')
  }

  function savePrePrompt(text: string) {
    setPrePrompt(text)
    store.savePrePrompt(text)
    setToast(text ? 'Ön istem kaydedildi' : 'Ön istem kaldırıldı')
  }

  function newChat() {
    setNewSettings(settings)
    setActiveId(null)
    setDraft('')
    setView('chat')
    setSidebarOpen(false)
  }

  // ——— Dışa ve içe aktarma ———
  function exportActive(kind: 'md' | 'json') {
    if (!active) return
    if (kind === 'md') downloadText(exportFileName(active, 'md'), chatToMarkdown(active), 'text/markdown')
    else downloadText(exportFileName(active, 'json'), exportJson([active]), 'application/json')
  }

  async function importChats(file: File) {
    try {
      const incoming = withFreshIds(parseImport(await file.text()), chats)
      await Promise.all(incoming.flatMap((c) => c.messages.filter((m) => m.images?.length).map((m) => putImages(m.id, m.images ?? []))))
      setChats((cs) => [...incoming, ...cs])
      setActiveId(incoming[0]?.id ?? activeId)
      setView('chat')
      setToast(incoming.length === 1 ? 'Sohbet içe aktarıldı' : `${incoming.length} sohbet içe aktarıldı`)
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Dosya içe aktarılamadı.')
    }
  }

  /** Karşılaştırmadaki bir yanıtı, istemle birlikte yeni bir sohbet olarak açar. */
  function compareToChat(p: ComparePrompt, reply: ChatMessage) {
    const modelId = reply.stats?.model ?? p.settings.model
    const target = models.find((m) => m.id === modelId)
    const user: ChatMessage = { id: uid(), role: 'user', content: p.text, images: p.images.length ? p.images : undefined, files: p.files.length ? p.files : undefined }
    if (p.images.length) void putImages(user.id, p.images)
    const chat: Chat = {
      id: uid(),
      title: titleFrom(p.text || p.files.map((f) => f.name).join(', ')),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [user, { ...reply, id: uid(), pending: false }],
      settings: { ...p.settings, model: modelId, maxTokens: Math.min(p.settings.maxTokens, maxOutputFor(target)) },
    }
    setChats((cs) => [chat, ...cs])
    setActiveId(chat.id)
    setView('chat')
    setToast('Sohbete aktarıldı')
  }

  // ——— Türetilen değerler ———
  const effective = useMemo(() => withPrePrompt(settings, prePrompt), [settings, prePrompt])
  const request = useMemo(() => requestParts(effective.system, messages), [effective.system, messages])
  const exactTokens = useTokenCount({
    apiKey,
    model: settings.model,
    system: request.system,
    messages: request.messages,
    draft,
    enabled: view === 'chat' && settings.model !== 'auto' && Boolean(model && isChatModel(model)),
  })
  const breakdown = useMemo(() => contextBreakdown(effective, model, messages, draft, exactTokens), [effective, model, messages, draft, exactTokens])
  const used = breakdown.system + breakdown.history + breakdown.draft
  const warnings = useMemo(() => paramWarnings(settings, model, used), [settings, model, used])
  const thinkingOn = Boolean(model?.capabilities?.thinking) && settings.thinking !== 'off'
  const costHint = useMemo(() => {
    if (!model) return undefined
    const info = priceInfo(model)
    if (info.free) return info.freeUntil ? `${fmtUntil(info.freeUntil)} ücretsiz` : 'Ücretsiz'
    const est = estimateCost(model, used, settings.maxTokens, priceScale)
    return est ? `≈ en çok ${fmtCR(est.max)}` : undefined
  }, [model, used, settings.maxTokens, priceScale])
  const codeBody = useMemo(() => {
    if (!showCode) return null
    const sample: ChatMessage[] = draft.trim()
      ? [...messages, { id: 'taslak', role: 'user', content: draft.trim() }]
      : messages.length
        ? messages
        : [{ id: 'ornek', role: 'user', content: 'Merhaba!' }]
    return buildChatBody(effective, model, sample, { stream: false, learnedEffort })
  }, [showCode, draft, messages, effective, model, learnedEffort])
  const visionModels = useMemo(() => {
    const ids = models.filter((m) => isChatModel(m) && m.capabilities?.vision).map((m) => m.id)
    return [...VISION_PREFERENCE.filter((id) => ids.includes(id)), ...ids.filter((id) => !VISION_PREFERENCE.includes(id))]
  }, [models])
  const compareModels = useMemo(
    () => compareColumns.flatMap((c) => models.filter((m) => m.id === c.model)).filter((m, i, a) => a.indexOf(m) === i),
    [compareColumns, models],
  )
  const compareWarnings = useMemo(
    () => paramWarnings(compareSettings, mergeModels(compareModels, learnedEffort)),
    [compareSettings, compareModels, learnedEffort],
  )

  /** Dar ekranda çekmeceyi, genişte kalıcı gizlemeyi değiştirir. */
  function toggleSidebar() {
    if (window.matchMedia('(max-width: 860px)').matches) setSidebarOpen((o) => !o)
    else
      setSidebarCollapsed((c) => {
        store.saveSidebarCollapsed(!c)
        return !c
      })
  }

  const chatModelIds = models.filter((m) => isChatModel(m)).map((m) => m.id)
  const contextInfo = breakdown.window
    ? {
        ratio: used / breakdown.window,
        label: `Bağlam: ${breakdown.exact ? '' : '≈'}${fmtInt(used)} / ${fmtTokens(breakdown.window, true)} token kullanılıyor (%${fmtInt(Math.round((used / breakdown.window) * 100))}); yanıt bütçesi ${fmtInt(breakdown.reserve)} token.`,
      }
    : undefined
  const history = messages.filter((m) => m.role === 'user' && m.content.trim()).map((m) => m.content)
  const commands: SlashCommand[] = [
    { name: 'yeni', hint: 'Yeni sohbet başlat', run: () => newChat() },
    {
      name: 'model',
      hint: 'Modeli değiştir, ör. /model deepseek',
      run: (arg) => {
        const id = chatModelIds.find((m) => m === arg) ?? chatModelIds.find((m) => m.startsWith(arg.toLowerCase()))
        if (arg && id) {
          updateSettings({ model: id, effort: null })
          setToast(`Model: ${id}`)
        } else setToast(`Modeller: ${chatModelIds.join(', ')}`)
      },
    },
    {
      name: 'düşünme',
      hint: 'Düşünmeyi aç ya da kapat: /düşünme aç',
      run: (arg) => {
        const off = /^(kapat|kapalı|off|hayır)/i.test(arg) || (!arg && settings.thinking !== 'off')
        updateSettings({ thinking: off ? 'off' : 'on' })
        setToast(off ? 'Düşünme kapalı' : 'Düşünme açık')
      },
    },
    {
      name: 'sistem',
      hint: 'Sistem talimatını ayarla: /sistem Türkçe ve kısa yanıtla',
      run: (arg) => {
        updateSettings({ system: arg })
        setToast(arg ? 'Sistem talimatı ayarlandı' : 'Sistem talimatı temizlendi')
      },
    },
    { name: 'sıkıştır', hint: 'Eski mesajları özetle, bağlamı boşalt: /sıkıştır kod kısmına odaklan', run: (arg) => void compact(arg) },
    { name: 'compact', hint: '/sıkıştır ile aynı', run: (arg) => void compact(arg) },
    {
      name: 'önistem',
      hint: 'Her sohbete eklenen ön istemi düzenle',
      run: (arg) => (arg ? savePrePrompt(arg) : setShowPrePrompt(true)),
    },
    { name: 'kod', hint: 'Bu isteğin curl, Python ya da JavaScript kodunu göster', run: () => setShowCode(true) },
    { name: 'indir', hint: 'Sohbeti Markdown olarak indir', run: () => exportActive('md') },
    { name: 'karşılaştır', hint: 'Modelleri karşılaştır görünümüne geç', run: () => setView('compare') },
  ]

  const prePromptAction: ComposerAction = {
    id: 'preprompt',
    icon: 'user',
    label: 'Ön istem',
    hint: prePrompt ? 'Açık; düzenlemek için tıklayın' : 'Kendinizi bir kez tanıtın, her sohbete eklensin',
    run: () => setShowPrePrompt(true),
  }
  const chatActions: ComposerAction[] = [
    prePromptAction,
    {
      id: 'compact',
      icon: 'compact',
      label: 'Sohbeti sıkıştır',
      hint: 'Eski mesajları özetler, bağlamı boşaltır',
      disabled: busyChatId !== null || !active || !canCompact(active.messages),
      run: () => void compact(),
    },
  ]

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
    <div className="app" data-view={view} data-sidebar={sidebarCollapsed ? 'collapsed' : 'shown'}>
      <TopBar
        quota={quota}
        rate={rate}
        theme={theme}
        onTheme={setTheme}
        onToggleSidebar={toggleSidebar}
        sidebarShown={!sidebarCollapsed}
        onToggleSettings={() => setSettingsOpen((o) => !o)}
        onForgetKey={() => forgetKey()}
        spentToday={spent}
      />
      <Sidebar
        chats={chats}
        activeId={activeId}
        open={sidebarOpen}
        view={view}
        onView={(v) => {
          setView(v)
          setSidebarOpen(false)
        }}
        onNew={newChat}
        onSelect={(id) => {
          setActiveId(id)
          setView('chat')
          setSidebarOpen(false)
        }}
        onDelete={(id) => {
          void deleteImages(chats.find((c) => c.id === id)?.messages.map((m) => m.id) ?? [])
          setChats((cs) => cs.filter((c) => c.id !== id))
          if (activeId === id) setActiveId(null)
        }}
        onExportAll={() => downloadText(exportFileName(null, 'json'), exportJson(chats), 'application/json')}
        onImport={(file) => void importChats(file)}
      />
      <main className="main" hidden={view !== 'chat'} aria-label="Sohbet">
        <ChatHeader
          title={active?.title ?? 'Yeni sohbet'}
          breakdown={breakdown}
          thinking={thinkingOn}
          cost={chatCost(messages)}
          canExport={Boolean(active && messages.length)}
          onExport={exportActive}
        />
        <Transcript
          messages={messages}
          busy={busy}
          onRegenerate={regenerate}
          onStarter={setDraft}
          onEdit={editMessage}
          onToolResults={submitToolResults}
          onUndoCompact={undoCompact}
        />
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
          costHint={costHint}
          models={chatModelIds}
          thinking={model?.capabilities?.thinking ? { on: settings.thinking !== 'off', onToggle: () => updateSettings({ thinking: settings.thinking === 'off' ? 'on' : 'off' }) } : undefined}
          context={contextInfo}
          commands={commands}
          history={history}
          actions={chatActions}
        />
      </main>
      <CompareView
        apiKey={apiKey}
        models={models}
        columns={compareColumns}
        onColumns={setCompareColumns}
        settings={compareSettings}
        prePrompt={prePrompt}
        composerActions={[prePromptAction]}
        learnedEffort={learnedEffort}
        priceScale={priceScale}
        concurrencyLimit={quota?.concurrency_limit ?? 4}
        hidden={view !== 'compare'}
        describeError={describeError}
        onHeaders={applyHeaders}
        onCharged={recordCharge}
        onSettled={() => refreshQuota(settings.model)}
        onToChat={compareToChat}
      />
      <StudioView
        apiKey={apiKey}
        models={models}
        hidden={view !== 'studio'}
        settingsOpen={settingsOpen}
        onCloseSettings={() => setSettingsOpen(false)}
        describeError={describeServiceError}
      />
      {view === 'chat' && (
        <SettingsPanel
          models={models}
          settings={settings}
          learnedEffort={learnedEffort}
          warnings={warnings}
          open={settingsOpen}
          onChange={updateSettings}
          onShowCode={() => setShowCode(true)}
          prePrompt={{ on: Boolean(prePrompt), onEdit: () => setShowPrePrompt(true) }}
          onReset={() => updateSettings({ ...defaultSettings(settings.model) })}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {view === 'compare' && (
        <SettingsPanel
          models={models}
          settings={compareSettings}
          learnedEffort={learnedEffort}
          warnings={compareWarnings}
          open={settingsOpen}
          onChange={(patch) => setCompareSettings((cur) => ({ ...cur, ...patch }))}
          prePrompt={{ on: Boolean(prePrompt), onEdit: () => setShowPrePrompt(true) }}
          onReset={() => setCompareSettings(defaultSettings())}
          onClose={() => setSettingsOpen(false)}
          compareModels={compareModels}
        />
      )}
      <div
        className="scrim"
        data-open={sidebarOpen || settingsOpen}
        onClick={() => {
          setSidebarOpen(false)
          setSettingsOpen(false)
        }}
      />
      <div className="toast" role="status" aria-live="polite">
        {toast}
      </div>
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
      {showPrePrompt && <PrePromptDialog value={prePrompt} onSave={savePrePrompt} onClose={() => setShowPrePrompt(false)} />}
    </div>
  )
}
