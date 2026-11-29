import { describe, expect, it } from 'vitest'
import { scaledSize } from './images'

describe('scaledSize', () => {
  it('sınırın altındaki görsele dokunmaz', () => {
    expect(scaledSize(1600, 900)).toBeNull()
    expect(scaledSize(2048, 2048)).toBeNull()
  })
  it('uzun kenarı sınıra indirip oranı korur', () => {
    expect(scaledSize(4096, 3072)).toEqual({ width: 2048, height: 1536 })
    expect(scaledSize(1000, 5000)).toEqual({ width: 410, height: 2048 })
  })
})
