import ReactMarkdown, { type Components } from 'react-markdown'
import rehypeHighlight from 'rehype-highlight'
import remarkGfm from 'remark-gfm'

// Ham HTML işlenmez (rehype-raw yok): model çıktısı sayfaya betik sokamaz.
// Dış görseller yüklenmez; izleme pikseli gibi istekleri önlemek için bağlantıya çevrilir.
const components: Components = {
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

export function Markdown({ text }: { text: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[[rehypeHighlight, { detect: true, ignoreMissing: true }]]} components={components}>
      {text}
    </ReactMarkdown>
  )
}
