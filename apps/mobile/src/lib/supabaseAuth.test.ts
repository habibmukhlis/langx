import { describe, expect, it } from 'vitest'
import { isValidUsername, normalizeUsername, usernameToAuthEmail } from './supabase'

describe('supabase username auth helpers', () => {
  it('normalizes whitespace and casing', () => {
    expect(normalizeUsername('  AlHaq_01  ')).toBe('alhaq_01')
  })

  it('validates allowed username format', () => {
    expect(isValidUsername('habib')).toBe(true)
    expect(isValidUsername('tarseen_user_9')).toBe(true)
    expect(isValidUsername('ab')).toBe(false)
    expect(isValidUsername('bad name')).toBe(false)
    expect(isValidUsername('user@mail.com')).toBe(false)
  })

  it('maps valid usernames to internal auth email identifiers', () => {
    expect(usernameToAuthEmail('Habib_1')).toBe('habib_1@users.tarseen.alhaq.uk')
  })

  it('rejects invalid usernames when building auth email', () => {
    expect(() => usernameToAuthEmail('a')).toThrow()
    expect(() => usernameToAuthEmail('no spaces')).toThrow()
  })
})
