# ============================================================================
# EVENTOS HUB — GitHub Secrets para CI/CD
# Configure estes valores em:
# GitHub → Settings → Secrets and variables → Actions
# ============================================================================

# --- Variáveis (Repository Variables — não secretas, mas úteis) ---
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=seu-anon-key-publico
VITE_APP_URL=https://eventos-hub.com
VITE_APP_NAME=EVENTOS HUB

# --- Secrets (Repository Secrets — valores sensíveis) ---
# Estes são usados no job de deploy para buildar a imagem Docker
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=seu-anon-key-publico
VITE_APP_URL=https://eventos-hub.com
VITE_APP_NAME=EVENTOS HUB

# ============================================================================
# Edge Functions do Supabase — configure via Supabase CLI ou Dashboard
# NUNCA coloque estes valores no GitHub (eles vão para o Supabase, não para o CI)
# ============================================================================

# IA Provider
AI_PROVIDER_API_KEY=sk-...
AI_PROVIDER_BASE_URL=https://api.example.com/v1
AI_PROVIDER_MODEL=...

# Email (Resend)
EMAIL_API_KEY=re_resend_key_...
EMAIL_FROM_ADDRESS=noreply@seudominio.com
EMAIL_API_BASE_URL=https://api.resend.com

# WhatsApp Cloud API
WHATSAPP_ACCESS_TOKEN=...
WHATSAPP_PHONE_NUMBER_ID=...
WHATSAPP_WEBHOOK_VERIFY_TOKEN=...
WHATSAPP_GRAPH_API_VERSION=v23.0
WHATSAPP_GRAPH_API_BASE_URL=https://graph.facebook.com

# Pagamentos
PAYMENT_PROVIDER=...
PAYMENT_WEBHOOK_SECRET=...
PAYMENT_API_KEY=...
