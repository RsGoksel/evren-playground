import { lazy, Suspense } from 'react'

// Markdown ve kod renklendirme ayrı bir parçada yüklenir; ilk açılış küçük kalır.
const Markdown = lazy(() => import('./Markdown'))

export function LazyMarkdown({ text }: { text: string }) {
  return (
    <Suspense fallback={<div className="plain-text">{text}</div>}>
      <Markdown text={text} />
    </Suspense>
  )
}
