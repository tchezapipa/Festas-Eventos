import { Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { ProtectedRoute } from '../components/auth/ProtectedRoute'
import { HomePage } from '../features/marketing/HomePage'
import { LoginPage } from '../features/auth/LoginPage'
import { RegisterPage } from '../features/auth/RegisterPage'
import { AuthCallbackPage } from '../features/auth/AuthCallbackPage'
import { TenantDashboard } from '../features/dashboard/TenantDashboard'
import MarketingDashboard from '../features/marketing/MarketingDashboard'
import CampaignList from '../features/marketing/CampaignList'
import CampaignDetail from '../features/marketing/CampaignDetail'
import CampaignForm from '../features/marketing/CampaignForm'
import EmailCampaignEditor from '../features/marketing/EmailCampaignEditor'
import SocialScheduler from '../features/marketing/SocialScheduler'
import SubscriptionManagement from '../features/billing/SubscriptionManagement'
import SubscriptionForm from '../features/billing/SubscriptionForm'
import { AgentsPage } from '../features/ai/AgentsPage'
import { ProductsPage } from '../features/catalog/ProductsPage'
import { OnboardingPage } from '../features/onboarding/OnboardingPage'
import { SuperAdminPage } from '../features/admin/SuperAdminPage'
import { ReferralsPage } from '../features/referrals/ReferralsPage'
import { VenuesManager } from '../features/venues/VenuesManager'
import { VenueAvailabilityManager } from '../features/venues/VenueAvailabilityManager'
import { VenueBookingsPage } from '../features/commerce/VenueBookingsPage'
import { OrdersPage } from '../features/commerce/OrdersPage'
import { PaymentsPage } from '../features/commerce/PaymentsPage'
import { QuotationsPage } from '../features/commerce/QuotationsPage'
import { LeadsPage } from '../features/crm/LeadsPage'
import { CustomersPage } from '../features/crm/CustomersPage'
import { ServicesPage } from '../features/catalog/ServicesPage'
import { ProductImagesManager } from '../features/catalog/ProductImagesManager'
import { SettingsPage } from '../features/settings/SettingsPage'
import { FornecedoresPage } from '../features/marketing/FornecedoresPage'
import { PublicLayout } from '../components/layout/PublicLayout'
import { MarketplacePage } from '../features/marketplace/MarketplacePage'
import { ProductDetailsPage as MarketplaceProductPage } from '../features/marketplace/ProductDetailsPage'
import { VenuesPage as MarketplaceVenuesPage } from '../features/marketplace/VenuesPage'
import { VenueDetailsPage } from '../features/marketplace/VenueDetailsPage'

function PublicShell() {
  return (
    <PublicLayout>
      <Outlet />
    </PublicLayout>
  )
}

const App = () => {
  return (
    <Routes>
      {/* Public routes (with public nav/footer) */}
      <Route element={<PublicShell />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/marketplace" element={<MarketplacePage />} />
        <Route path="/marketplace/:slug" element={<MarketplaceProductPage />} />
        <Route path="/saloes" element={<MarketplaceVenuesPage />} />
        <Route path="/saloes/:slug" element={<VenueDetailsPage />} />
        <Route path="/para-fornecedores" element={<FornecedoresPage />} />
      </Route>

      {/* Auth (layout próprio) */}
      <Route path="/entrar" element={<LoginPage />} />
      <Route path="/registar" element={<RegisterPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />

      {/* Protected app routes (multi-tenant shell) */}
      <Route path="app" element={<AppShell />}>
        <Route index element={<TenantDashboard />} />
        <Route element={<ProtectedRoute />}>
          <Route path="nova-organizacao" element={<OnboardingPage />} />
          <Route path="admin" element={<SuperAdminPage />} />
          <Route path="marketing" element={<MarketingDashboard />} />
          <Route path="marketing/campanhas" element={<CampaignList />} />
          <Route path="marketing/campanhas/:id" element={<CampaignDetail />} />
          <Route path="marketing/campanhas/nova" element={<CampaignForm />} />
          <Route path="marketing/campanhas/:id/editar" element={<CampaignForm />} />
          <Route path="marketing/email" element={<EmailCampaignEditor />} />
          <Route path="marketing/social" element={<SocialScheduler />} />
          <Route path="referrals" element={<ReferralsPage />} />
          <Route path="billing" element={<SubscriptionManagement />} />
          <Route path="billing/subscriptions" element={<SubscriptionManagement />} />
          <Route path="billing/subscriptions/nova" element={<SubscriptionForm />} />
          <Route path="billing/subscriptions/assinar/:planId" element={<SubscriptionForm />} />
          <Route path="ia" element={<AgentsPage />} />
          <Route path="catalogo" element={<ProductsPage />} />
          <Route path="catalogo/servicos" element={<ServicesPage />} />
          <Route path="produtos/:id/imagens" element={<ProductImagesManager />} />
          <Route path="salao" element={<VenuesManager />} />
          <Route path="salao/:venueId/disponibilidade" element={<VenueAvailabilityManager />} />
          <Route path="reservas" element={<VenueBookingsPage />} />
          <Route path="encomendas" element={<OrdersPage />} />
          <Route path="orcamentos" element={<QuotationsPage />} />
          <Route path="pagamentos" element={<PaymentsPage />} />
          <Route path="crm" element={<LeadsPage />} />
          <Route path="clientes" element={<CustomersPage />} />
          <Route path="definicoes" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
