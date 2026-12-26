import { describe, it, expect } from 'vitest'
import { cn } from '../lib/cn'
import { formatCurrency, formatDate, formatDateTime, initials } from '../lib/format'

describe('cn (class utility)', () => {
  it('mescla classes condicionais e valores falsos', () => {
    expect(cn('a', 'b')).toBe('a b')
    expect(cn('base', false && 'hidden', true && 'visible')).toBe('base visible')
    expect(cn(null, undefined, 0, '', 'ok')).toBe('ok')
  })
})

describe('formatCurrency', () => {
  it('formata valor em AOA por defeito', () => {
    expect(formatCurrency(1250.5)).toContain('Kz')
    expect(formatCurrency(1250.5)).toContain('250,50')
  })

  it('retorna traço para nulo/indefinido', () => {
    expect(formatCurrency(null)).toBe('—')
    expect(formatCurrency(undefined)).toBe('—')
  })

  it('aceita outra moeda', () => {
    expect(formatCurrency(100, 'USD')).toContain('US$')
  })
})

describe('formatDate / formatDateTime', () => {
  it('retorna traço para vazio', () => {
    expect(formatDate(null)).toBe('—')
    expect(formatDateTime(null)).toBe('—')
  })

  it('formata data válida', () => {
    const d = formatDate('2026-11-24T10:00:00Z')
    expect(d).toContain('2026')
  })
})

describe('initials', () => {
  it('extrai iniciais de até duas palavras', () => {
    expect(initials('Ana Miguel')).toBe('AM')
    expect(initials('Maria da Silva')).toBe('MD')
    expect(initials('José')).toBe('J')
    expect(initials('')).toBe('')
  })
})
