import { describe, it, expect } from 'vitest'
import { slugify } from './slug'

describe('slugify', () => {
  it('remove acentos e baixa para minúsculas', () => {
    expect(slugify('Festas da Ana — Decoração')).toBe('festas-da-ana-decoracao')
  })

  it('normaliza espaços, símbolos e hífenes repetidos', () => {
    expect(slugify('  Casamentos   &  Eventos!  ')).toBe('casamentos-eventos')
    expect(slugify('Salão---Lisboa')).toBe('salao-lisboa')
  })

  it('remove hífenes nas extremidades', () => {
    expect(slugify('-Angola-')).toBe('angola')
  })

  it('devolve string vazia quando não há caracteres válidos', () => {
    expect(slugify('!!!')).toBe('')
  })
})
