import { describe, expect, it } from 'vitest'
import { at, capitalize } from './util'

describe('at', () => {
  it('gives the item, even if that is undefined or empty', () => {
    expect(at(['a', 'b'], 1)).toBe('b')
    expect(at([undefined, ''], 0)).toBeUndefined()
    expect(at('घर', 1)).toBe('र')
  })

  it('fails with the position when there is none', () => {
    for (const i of [-1, 2, 0.5, NaN]) expect(() => at(['a', 'b'], i)).toThrow(`No item ${i} in a list of 2`)
    expect(() => at('', 0)).toThrow(RangeError)
  })
})

it('capitalize leaves the rest and empty text alone', () => {
  expect(['time', 'missed wORDS', ''].map(capitalize)).toEqual(['Time', 'Missed wORDS', ''])
})
