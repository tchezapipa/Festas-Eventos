// Alfabeto sem caracteres ambíguos (0/O, 1/I/L) para códigos de indicação legíveis.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

/** Gera um código de indicação no formato EH-XXXXXXXX. */
export function generateReferralCode(length = 8) {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  let result = ''
  for (let index = 0; index < bytes.length; index += 1) {
    result += CODE_ALPHABET[bytes[index]! % CODE_ALPHABET.length]
  }
  return `EH-${result}`
}

export const REFERRAL_STATUSES = [
  'pending',
  'registered',
  'qualified',
  'converted',
  'rewarded',
  'expired',
  'cancelled',
] as const

export type ReferralStatusValue = (typeof REFERRAL_STATUSES)[number]

export const REFERRAL_STATUS_LABELS: Record<ReferralStatusValue, string> = {
  pending: 'Pendente',
  registered: 'Registada',
  qualified: 'Qualificada',
  converted: 'Convertida',
  rewarded: 'Recompensada',
  expired: 'Expirada',
  cancelled: 'Cancelada',
}

export const REWARD_STATUSES = ['pending', 'approved', 'paid', 'cancelled'] as const

export type RewardStatusValue = (typeof REWARD_STATUSES)[number]

export const REWARD_STATUS_LABELS: Record<RewardStatusValue, string> = {
  pending: 'Pendente',
  approved: 'Aprovada',
  paid: 'Paga',
  cancelled: 'Cancelada',
}

/** Indica se a indicação ainda pode ser convertida. */
export function canConvertReferral(status: ReferralStatusValue) {
  return status === 'pending' || status === 'registered' || status === 'qualified'
}
