import { describe, it, expect } from 'vitest'
import { classList } from '@/utils/classList'

describe('classList', () => {
  it('joins truthy class names and drops falsy ones', () => {
    expect(classList('a', false, 'b')).toBe('a b')
  })

  it('returns an empty string with no arguments', () => {
    expect(classList()).toBe('')
  })
})
