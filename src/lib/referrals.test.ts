import { describe, it, expect } from 'vitest'
import {
  canConvertReferral,
  generateReferralCode,
  REFERRAL_STATUSES,
  REFERRAL_STATUS_LABELS,
  REWARD_STATUSES,
  REWARD_STATUS_LABELS,
} from './referrals'

describe('generateReferralCode', () => {
  it('gera códigos no formato EH-XXXXXXXX', () => {
    const code = generateReferralCode()
    expect(code).toMatch(/^EH-[A-HJ-NP-Z2-9]{8}$/)
  })

  it('não usa caracteres ambíguos (0, O, 1, I, L)', () => {
    for (let index = 0; index < 50; index += 1) {
      const body = generateReferralCode().slice(3)
      expect(body).not.toMatch(/[01OIL]/)
    }
  })

  it('respeita o comprimento pedido', () => {
    expect(generateReferralCode(6).slice(3)).toHaveLength(6)
  })

  it('gera códigos distintos em sequência', () => {
    const codes = new Set(Array.from({ length: 200 }, () => generateReferralCode()))
    expect(codes.size).toBeGreaterThan(190)
  })
})

describe('canConvertReferral', () => {
  it('permite converter enquanto a indicação não foi convertida', () => {
    expect(canConvertReferral('pending')).toBe(true)
    expect(canConvertReferral('registered')).toBe(true)
    expect(canConvertReferral('qualified')).toBe(true)
  })

  it('bloqueia estados finais', () => {
    expect(canConvertReferral('converted')).toBe(false)
    expect(canConvertReferral('rewarded')).toBe(false)
    expect(canConvertReferral('expired')).toBe(false)
    expect(canConvertReferral('cancelled')).toBe(false)
  })
})

describe('catálogos de estado', () => {
  it('tem rótulos para todos os estados de indicação', () => {
    for (const status of REFERRAL_STATUSES) {
      expect(REFERRAL_STATUS_LABELS[status]).toBeTruthy()
    }
  })

  it('tem rótulos para todos os estados de recompensa', () => {
    for (const status of REWARD_STATUSES) {
      expect(REWARD_STATUS_LABELS[status]).toBeTruthy()
    }
  })
})
