import type { Element, ElementContent } from 'hast'
import { toJsxRuntime } from 'hast-util-to-jsx-runtime'
import { memo, useMemo, useState } from 'react'
import { Fragment, jsx, jsxs } from 'react/jsx-runtime'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { highlight } from '../lib/highlight'
import { Icon } from './Icon'

function textOf(nodes: ElementContent[]): string {
  return nodes.map((n) => (n.type === 'text' ? n.value : n.type === 'element' ? textOf(n.children) : '')).join('')
}

/** AI Studio tarzı kod bloğu: dil etiketi, kopyalama düğmesi ve sözdizimi renklendirmesi. */
function CodeBlock({ node }: { node?: Element }) {
  const [copied, setCopied] = useState(false)
  const code = node?.children.find((c): c is Element => c.type === 'element' && c.tagName === 'code')
  const classes = (code?.properties.className as string[] | undefined) ?? []
  const declared = classes.find((c) => c.startsWith('language-'))?.slice('language-'.length) ?? null
  const text = code ? textOf(code.children).replace(/\n$/, '') : ''
  const { tree, language } = useMemo(() => highlight(text, declared?.toLowerCase() ?? null), [text, declared])

  return (
    <div className="codeblock-wrap">
      <div className="codeblock-wrap__head">
        <span>{declared ?? language ?? 'metin'}</span>
        <span className="codeblock-wrap__actions">
          {window.evrenVscode && (
            <button
              type="button"
              className="btn btn--ghost btn--small codeblock-wrap__insert"
              title="Kodu son açık dosyada imlecin olduğu yere ekler; seçili metin varsa onun yerine koyar"
              onClick={() => window.evrenVscode?.insert(text, declared ?? language ?? undefined)}
            >
              <Icon name="download" size={14} /> Editöre ekle
            </button>
          )}
        <button
          type="button"
          className="btn btn--ghost btn--small"
          onClick={async () => {
            await navigator.clipboard.writeText(text)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
        >
          <Icon name="copy" size={14} /> {copied ? 'Kopyalandı' : 'Kopyala'}
        </button>
        </span>
      </div>
      <pre>
        <code className={`hljs${language ? ` language-${language}` : ''}`}>{tree ? toJsxRuntime(tree, { Fragment, jsx, jsxs }) : text}</code>
      </pre>
    </div>
  )
}

// Ham HTML işlenmez (rehype-raw yok): model çıktısı sayfaya betik sokamaz.
// Dış görseller yüklenmez; izleme pikseli gibi istekleri önlemek için bağlantıya çevrilir.
const components: Components = {
  pre: ({ node }) => <CodeBlock node={node} />,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
  img: ({ src, alt }) => (
    <a href={typeof src === 'string' ? src : undefined} target="_blank" rel="noopener noreferrer">
      [görsel: {alt || 'bağlantı'}]
    </a>
  ),
}

function MarkdownImpl({ text }: { text: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {text}
    </ReactMarkdown>
  )
}

export default memo(MarkdownImpl)
