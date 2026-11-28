import { fmtRelative } from '../lib/format'
import type { Chat } from '../lib/types'
import { Icon } from './Icon'

interface Props {
  chats: Chat[]
  activeId: string | null
  open: boolean
  onSelect: (id: string) => void
  onNew: () => void
  onDelete: (id: string) => void
}

export function Sidebar({ chats, activeId, open, onSelect, onNew, onDelete }: Props) {
  const sorted = [...chats].sort((a, b) => b.updatedAt - a.updatedAt)
  return (
    <nav className="sidebar" data-open={open} aria-label="Sohbetler">
      <div className="sidebar__head">
        <button type="button" className="nav-item" onClick={onNew}>
          <Icon name="plus" size={16} /> Yeni sohbet
        </button>
      </div>
      <p className="sidebar__label">Sohbetler</p>
      {sorted.length === 0 ? (
        <p className="sidebar__empty">Sohbetleriniz bu tarayıcıda saklanır.</p>
      ) : (
        <ul className="chat-list">
          {sorted.map((chat) => (
            <li key={chat.id} className="chat-list__item" aria-current={chat.id === activeId}>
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
      <div className="sidebar__foot">
        Açık kaynak, resmi olmayan istemci.{' '}
        <a href="https://evren.ssyz.org.tr/llm/models" target="_blank" rel="noopener noreferrer">
          EVREN model belgeleri
        </a>
      </div>
    </nav>
  )
}
