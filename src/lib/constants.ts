export const APP_NAME = 'EVENTOS HUB'

export const ANGOLA_PROVINCES = [
  ' Bengo',
  'Benguela',
  'Bié',
  'Cabinda',
  'Cuando Cubango',
  'Cuanza Norte',
  'Cuanza Sul',
  'Cunene',
  'Huambo',
  'Huíla',
  'Luanda',
  'Lunda Norte',
  'Lunda Sul',
  'Malanje',
  'Moxico',
  'Namibe',
  'Uíge',
  'Zaire',
] as const

export const LEAD_STATUSES = [
  'new',
  'contacted',
  'qualified',
  'negotiation',
  'proposal_sent',
  'won',
  'lost',
] as const

export const PERMISSIONS = {
  tenant: 'tenant.manage',
  members: 'members.manage',
  catalog: 'catalog.manage',
  venues: 'venues.manage',
  bookings: 'bookings.manage',
  orders: 'orders.manage',
  customers: 'customers.manage',
  crm: 'crm.manage',
  marketing: 'marketing.manage',
  ai: 'ai.manage',
  reports: 'reports.view',
} as const
