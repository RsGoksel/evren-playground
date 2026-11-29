import { describe, expect, it } from 'vitest'
import { highlight } from './highlight'

describe('highlight', () => {
  it('belirtilen dili ve takma adını renklendirir', () => {
    expect(highlight('def f():\n    return 1', 'py').tree).not.toBeNull()
    expect(highlight('const a = 1', 'ts').language).toBe('ts')
  })
  it('dil belirtilmemişse tanır', () => {
    expect(highlight('SELECT id, name FROM users WHERE id = 1;', null).language).toBe('sql')
  })
  it('bilinmeyen dilde düz metne döner', () => {
    expect(highlight('foo', 'brainfuck')).toEqual({ tree: null, language: 'brainfuck' })
  })
})
