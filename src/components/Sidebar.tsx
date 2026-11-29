import { fmtRelative } from '../lib/format'
import type { Chat, View } from '../lib/types'
import { Icon } from './Icon'

interface Props {
  chats: Chat[]
  activeId: string | null
  open: boolean
  view: View
  onView: (view: View) => void
  onSelect: (id: string) => void
  onNew: () => void
  onDelete: (id: string) => void
  onExportAll: () => void
  onImport: (file: File) => void
}

export function Sidebar({ chats, activeId, open, view, onView, onSelect, onNew, onDelete, onExportAll, onImport }: Props) {
  const sorted = [...chats].sort((a, b) => b.updatedAt - a.updatedAt)
  return (
    <nav className="sidebar" data-open={open} aria-label="Sohbetler">
      <div className="sidebar__head">
        <button type="button" className="nav-item" onClick={onNew}>
          <Icon name="plus" size={16} /> Yeni sohbet
        </button>
        <button type="button" className="nav-item" aria-current={view === 'compare'} onClick={() => onView('compare')}>
          <Icon name="columns" size={16} /> Modelleri karşılaştır
        </button>
        <button type="button" className="nav-item" aria-current={view === 'studio'} onClick={() => onView('studio')}>
          <Icon name="wave" size={16} /> OCR ve ses
        </button>
      </div>
      <p className="sidebar__label">Sohbetler</p>
      {sorted.length === 0 ? (
        <p className="sidebar__empty">Sohbetleriniz bu tarayıcıda saklanır.</p>
      ) : (
        <ul className="chat-list">
          {sorted.map((chat) => (
            <li key={chat.id} className="chat-list__item" aria-current={view === 'chat' && chat.id === activeId}>
              <button type="button" className="chat-list__open" onClick={() => onSelect(chat.id)} title={`${chat.settings.model}, ${fmtRelative(chat.updatedAt)}`}>
                <span className="chat-list__title">{chat.title}</span>
              </button>
              <button
                type="button"
                className="icon-btn chat-list__delete"
                aria-label={`"${chat.title}" sohbetini sil`}
                onClick={() => {
                  if (window.confirm(`"${chat.title}" silinsin mi? Bu işlem geri alınamaz.`)) onDelete(chat.id)
                }}
              >
                <Icon name="trash" size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="sidebar__tools">
        <button type="button" className="nav-item nav-item--small" onClick={onExportAll} disabled={!chats.length}>
          <Icon name="download" size={15} /> Tümünü dışa aktar
        </button>
        <label className="nav-item nav-item--small">
          <Icon name="upload" size={15} /> İçe aktar
          <input
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) onImport(file)
              e.target.value = ''
            }}
          />
        </label>
      </div>
      <div className="sidebar__foot">
        Açık kaynak, resmi olmayan istemci.{' '}
        <a href="https://evren.ssyz.org.tr/llm/models" target="_blank" rel="noopener noreferrer">
          EVREN model belgeleri
        </a>
      </div>
    </nav>
  )
}
