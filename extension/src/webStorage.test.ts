import { describe, expect, it } from 'vitest'
import { mergeChats } from './webStorage'

const list = (...chats: [string, number][]) => JSON.stringify(chats.map(([id, updatedAt]) => ({ id, updatedAt })))
const ids = (raw: string) => (JSON.parse(raw) as { id: string }[]).map((c) => c.id)

describe('sekmeler arası sohbet birleştirme', () => {
  it('tek sekmede gönderilen liste olduğu gibi yazılır', () => {
    expect(mergeChats(list(['a', 1]), list(['a', 1]), list(['b', 2], ['a', 1]))).toBe(list(['b', 2], ['a', 1]))
  })

  it('öbür sekmede açılan sohbet silinmez', () => {
    // A sekmesi [a] ile açıldı; B sekmesi b'yi ekledi; A şimdi a'yı güncelliyor.
    const stored = list(['b', 5], ['a', 1])
    expect(ids(mergeChats(stored, list(['a', 1]), list(['a', 6])))).toEqual(['b', 'a'])
  })

  it('bu sekmede silinen sohbet geri gelmez', () => {
    expect(ids(mergeChats(list(['a', 1], ['c', 2]), list(['a', 1], ['c', 2]), list(['a', 1])))).toEqual(['a'])
  })

  it('aynı sohbetin daha yeni hâli korunur', () => {
    const merged = JSON.parse(mergeChats(list(['a', 9]), list(['a', 1]), list(['a', 3]))) as { updatedAt: number }[]
    expect(merged[0].updatedAt).toBe(9)
  })

  it('bozuk değerler boş liste sayılır', () => {
    expect(ids(mergeChats('bozuk', undefined, list(['a', 1])))).toEqual(['a'])
  })
})
