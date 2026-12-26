export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Profile = {
  id: string
  full_name: string | null
  phone: string | null
  avatar_url: string | null
  locale: string
  is_platform_admin: boolean
  active_tenant_id: string | null
  created_at: string
  updated_at: string
}

export type Tenant = {
  id: string
  name: string
  slug: string
  status: 'trial' | 'active' | 'suspended' | 'cancelled'
  logo_url: string | null
  primary_color: string
  timezone: string
  currency: string
  country_code: string
  contact_email: string | null
  contact_phone: string | null
  whatsapp_number: string | null
  created_at: string
  updated_at: string
}

export type TenantSettings = {
  id: string
  tenant_id: string
  plan_key: string
  max_users: number
  max_products: number
  max_reservations: number
  max_ai_agents: number
  max_campaigns: number
  features: Json
  branding: Json
  created_at: string
  updated_at: string
}

export type Customer = {
  id: string
  tenant_id: string
  name: string
  email: string | null
  phone: string | null
  company: string | null
  province: string | null
  municipality: string | null
  neighborhood: string | null
  created_at: string
  updated_at: string
}

export type TenantMember = {
  id: string
  tenant_id: string
  user_id: string
  role_id: string
  status: 'invited' | 'active' | 'suspended'
  created_at: string
  updated_at: string
}

export type Role = {
  id: string
  name: string
  description: string | null
  is_platform_role: boolean
}

export type Permission = {
  id: string
  key: string
  description: string | null
  resource: string
  action: string
}

export type Category = {
  id: string
  tenant_id: string | null
  name: string
  slug: string
  icon: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export type Product = {
  id: string
  tenant_id: string
  category_id: string | null
  name: string
  slug: string
  sku: string
  description: string | null
  commercial_model: 'sale' | 'rental'
  sale_price: number | null
  rental_price_per_day: number | null
  deposit_amount: number | null
  stock_quantity: number
  is_published: boolean
  allows_delivery: boolean
  allows_pickup: boolean
  province: string | null
  municipality: string | null
  neighborhood: string | null
  created_at: string
  updated_at: string
}

export type Venue = {
  id: string
  tenant_id: string
  name: string
  slug: string
  description: string | null
  province: string | null
  municipality: string | null
  neighborhood: string | null
  address: string | null
  latitude: number | null
  longitude: number | null
  max_capacity: number
  price_hour: number | null
  price_half_day: number | null
  price_full_day: number | null
  is_published: boolean
  created_at: string
  updated_at: string
}

export type Lead = {
  id: string
  tenant_id: string
  name: string
  email: string | null
  phone: string | null
  company: string | null
  interest: string | null
  status: string
  score: number
  estimated_budget: number | null
  owner_id: string | null
  next_action_at: string | null
  created_at: string
  updated_at: string
}

export type VenueBooking = {
  id: string
  tenant_id: string
  venue_id: string
  customer_id: string | null
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'refunded'
  start_at: string
  end_at: string
  price_cents: number
  deposit_cents: number
  caucao_cents: number
  notes: string | null
  venues?: { name: string | null } | null
  customers?: { name: string | null } | null
  created_at: string
  updated_at: string
}

export type Order = {
  id: string
  tenant_id: string
  customer_id: string | null
  status: string
  total_cents: number
  paid_cents: number
  currency: string
  notes: string | null
  customers?: { name: string | null } | null
  created_at: string
  updated_at: string
}

export type Payment = {
  id: string
  tenant_id: string
  order_id: string | null
  booking_id: string | null
  amount_cents: number
  currency: string
  status: string
  provider: string | null
  provider_reference: string | null
  confirmed_at: string | null
  created_at: string
  updated_at: string
}

export type Quotation = {
  id: string
  tenant_id: string
  lead_id: string | null
  customer_id: string | null
  title: string
  total_cents: number
  status: string
  valid_until: string | null
  leads?: { name: string | null } | null
  customers?: { name: string | null } | null
  created_at: string
  updated_at: string
}

export type AiAgentTemplate = {
  id: string
  code: string
  name: string
  description: string | null
  category: string
  allowed_tools: string[]
  config: Json
  monthly_usage_limit: number | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export type AiAgent = {
  id: string
  tenant_id: string
  code: string
  name: string
  description: string | null
  category: string
  status: 'active' | 'paused' | 'error'
  is_active: boolean
  allowed_tools: string[]
  config: Json
  monthly_usage_limit: number | null
  created_at: string
  updated_at: string
}

export type AiApproval = {
  id: string
  tenant_id: string
  task_id: string | null
  agent_id: string
  action_type: string
  payload: Json
  status: 'pending' | 'approved' | 'rejected' | 'executed' | 'expired'
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

export type ProductImage = {
  id: string
  product_id: string
  storage_path: string
  url: string | null
  is_cover: boolean
  created_at: string
}

export type VenueAvailability = {
  id: string
  venue_id: string
  start_at: string
  end_at: string
  is_blocked: boolean
  created_at: string
  updated_at: string
}

export type Service = {
  id: string
  tenant_id: string
  service_provider_id: string | null
  category_id: string | null
  name: string
  description: string | null
  price_cents: number | null
  is_published: boolean
  service_provider?: { name: string | null } | null
  categories?: { name: string | null } | null
  created_at: string
  updated_at: string
}

export type AiTask = {
  id: string
  tenant_id: string
  agent_id: string
  status: 'pending' | 'running' | 'awaiting_approval' | 'completed' | 'failed'
  priority: number
  input: Json
  output: Json | null
  error_message: string | null
  created_at: string
  updated_at: string
}

export type MarketingCampaign = {
  id: string
  tenant_id: string
  name: string
  objective: string | null
  status: 'draft' | 'scheduled' | 'published' | 'completed'
  start_at: string | null
  end_at: string | null
  budget_cents: number
  created_at: string
  updated_at: string
}

export type SocialAccount = {
  id: string
  tenant_id: string
  platform: string
  account_id: string
  account_name: string | null
  access_token_encrypted: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export type SocialPost = {
  id: string
  tenant_id: string
  campaign_id: string | null
  social_account_id: string | null
  content: string
  status: 'draft' | 'scheduled' | 'published' | 'failed'
  scheduled_at: string | null
  published_at: string | null
  external_post_id: string | null
  created_at: string
  updated_at: string
  social_accounts?: { platform: string | null; account_name: string | null } | null
}

export type SubscriptionPlan = {
  id: string
  key: string
  name: string
  description: string | null
  monthly_price_cents: number
  yearly_price_cents: number
  max_users: number
  max_products: number
  max_reservations: number
  max_ai_agents: number
  max_campaigns: number
  features: Json
  is_active: boolean
  created_at: string
  updated_at: string
}

export type Subscription = {
  id: string
  tenant_id: string
  plan_id: string
  status: 'trialing' | 'active' | 'past_due' | 'canceled' | 'unpaid'
  started_at: string | null
  ends_at: string | null
  canceled_at: string | null
  created_at: string
  updated_at: string
  subscription_plans?: SubscriptionPlan | null
}

export type EmailLog = {
  id: string
  tenant_id: string
  to_email: string
  subject: string
  status: string
  created_at: string
}

export type ReferralStatus =
  | 'pending'
  | 'registered'
  | 'qualified'
  | 'converted'
  | 'rewarded'
  | 'expired'
  | 'cancelled'

export type Referral = {
  id: string
  tenant_id: string
  code: string
  referrer_customer_id: string | null
  referrer_user_id: string | null
  referred_name: string
  referred_email: string | null
  referred_phone: string | null
  reward_percent: number
  status: ReferralStatus
  source: string | null
  notes: string | null
  converted_order_id: string | null
  converted_booking_id: string | null
  expires_at: string | null
  created_at: string
  updated_at: string
}

export type ReferralRewardStatus = 'pending' | 'approved' | 'paid' | 'cancelled'

export type ReferralReward = {
  id: string
  tenant_id: string
  referral_id: string
  amount_cents: number
  status: ReferralRewardStatus
  approved_by: string | null
  paid_at: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

type TableDefinition<Row, Insert = Partial<Row>, Update = Partial<Insert>> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

export type Database = {
  public: {
    Tables: {
      profiles: TableDefinition<Profile>
      tenants: TableDefinition<Tenant>
      tenant_members: TableDefinition<TenantMember>
      tenant_settings: TableDefinition<TenantSettings>
      roles: TableDefinition<Role>
      permissions: TableDefinition<Permission>
      role_permissions: TableDefinition<{ role_id: string; permission_id: string }>
      categories: TableDefinition<Category>
      products: TableDefinition<Product>
      venues: TableDefinition<Venue>
      product_images: TableDefinition<ProductImage>
      venue_availability: TableDefinition<VenueAvailability>
      venue_bookings: TableDefinition<VenueBooking>
      services: TableDefinition<Service>
      carts: TableDefinition<{ id: string; tenant_id: string; customer_id: string | null; session_id: string | null; created_at: string; updated_at: string }>
      cart_items: TableDefinition<{ id: string; cart_id: string; product_id: string; variant_id: string | null; quantity: number; unit_price_cents: number; created_at: string; updated_at: string }>
      orders: TableDefinition<Order>
      order_items: TableDefinition<{ id: string; order_id: string; product_id: string; variant_id: string | null; quantity: number; unit_price_cents: number; commercial_model: 'sale' | 'rental'; rental_start_date: string | null; rental_end_date: string | null; deposit_cents: number; created_at: string; updated_at: string }>
      payments: TableDefinition<Payment>
      invoices: TableDefinition<{ id: string; tenant_id: string; order_id: string | null; number: string; total_cents: number; paid_cents: number; status: string; issued_at: string | null; created_at: string; updated_at: string }>
      refunds: TableDefinition<{ id: string; tenant_id: string; payment_id: string; amount_cents: number; reason: string | null; status: string; created_at: string; updated_at: string }>
      commissions: TableDefinition<{ id: string; tenant_id: string; order_id: string | null; booking_id: string | null; amount_cents: number; percent: number; created_at: string }>
      quotations: TableDefinition<Quotation>
      customers: TableDefinition<Customer>
      leads: TableDefinition<Lead>
      ai_agent_templates: TableDefinition<AiAgentTemplate>
      ai_agents: TableDefinition<AiAgent>
      ai_approvals: TableDefinition<AiApproval>
      ai_tasks: TableDefinition<AiTask>
      marketing_campaigns: TableDefinition<MarketingCampaign>
      social_accounts: TableDefinition<SocialAccount>
      social_posts: TableDefinition<SocialPost>
      subscription_plans: TableDefinition<SubscriptionPlan>
      subscriptions: TableDefinition<Subscription>
      email_logs: TableDefinition<EmailLog>
      referrals: TableDefinition<Referral>
      referral_rewards: TableDefinition<ReferralReward>
    }
    Views: Record<string, never>
    Functions: {
      fn_create_tenant: {
        Args: { p_name: string; p_slug: string; p_plan_key?: string }
        Returns: string
      }
      fn_set_active_tenant: {
        Args: { p_tenant_id: string }
        Returns: undefined
      }
      fn_register_referral_conversion: {
        Args: {
          p_referral_id: string
          p_amount_cents?: number
          p_order_id?: string | null
          p_booking_id?: string | null
          p_notes?: string | null
        }
        Returns: string
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
