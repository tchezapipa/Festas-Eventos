const aoaFormatter = new Intl.NumberFormat('pt-AO', {
  style: 'currency',
  currency: 'AOA',
  maximumFractionDigits: 2,
})

const dateFormatter = new Intl.DateTimeFormat('pt-PT', {
  dateStyle: 'medium',
})

const dateTimeFormatter = new Intl.DateTimeFormat('pt-PT', {
  dateStyle: 'short',
  timeStyle: 'short',
})

export function formatCurrency(value: number | null | undefined, currency = 'AOA') {
  if (value === null || value === undefined) return '—'

  if (currency === 'AOA') return aoaFormatter.format(value)
  return new Intl.NumberFormat('pt-PT', { style: 'currency', currency }).format(value)
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return '—'
  return dateFormatter.format(new Date(value))
}

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return '—'
  return dateTimeFormatter.format(new Date(value))
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}
