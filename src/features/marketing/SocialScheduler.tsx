import { useEffect, useState } from 'react'
import { useTenant } from '../../contexts/TenantContext'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { LoadingState } from '../../components/ui/LoadingState'
import { requireSupabase, supabase } from '../../lib/supabase'

interface SocialPostForm {
  platform: 'facebook' | 'instagram' | 'twitter' | 'linkedin'
  content: string
  scheduled_at: string
}

export default function SocialScheduler() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<SocialPostForm>({
    platform: 'facebook',
    content: '',
    scheduled_at: '',
  })
  const [success, setSuccess] = useState<string | null>(null)
  const { activeTenant } = useTenant()
  const tenantId = activeTenant?.id

  const fetchPosts = async () => {
    if (!supabase) {
      setError('Supabase não está configurado.')
      setLoading(false)
      return
    }
    try {
      const query = requireSupabase()
        .from('social_posts')
        .select('*')
        .order('created_at', { ascending: false })
      if (tenantId) query.eq('tenant_id', tenantId)
      const { error: fetchError } = await query
      if (fetchError) throw fetchError
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load social posts')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPosts()
  }, [tenantId])

  const handlePlatformChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setForm((prev) => ({ ...prev, platform: e.target.value as SocialPostForm['platform'] }))
  }

  const handleContentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, content: e.target.value }))
  }

  const handleScheduleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, scheduled_at: e.target.value }))
  }

  const handleSubmit = async () => {
    setLoading(true)
    setError(null)
    setSuccess(null)

    if (!supabase || !tenantId) {
      setError('Supabase não está configurado ou sem tenant ativo.')
      setLoading(false)
      return
    }

    try {
      const { error: insertError } = await requireSupabase().from('social_posts').insert({
        tenant_id: tenantId,
        content: form.content,
        status: 'draft',
        scheduled_at: form.scheduled_at || null,
      })

      if (insertError) throw insertError

      setSuccess('Post scheduled successfully!')
      setTimeout(() => {
        setForm({ platform: 'facebook', content: '', scheduled_at: '' })
        setSuccess(null)
        void fetchPosts()
      }, 1000)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <LoadingState label="A carregar publicações…" />
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-100 border border-red-200 text-red-700 px-4 py-3 rounded-md">
          <strong className="font-bold">Error:</strong> {error}
        </div>
      </div>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Social Media Scheduler</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex items-center mb-4">
            <select
              value={form.platform}
              onChange={handlePlatformChange}
              className="mr-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
            >
              <option value="facebook">Facebook</option>
              <option value="instagram">Instagram</option>
              <option value="twitter">Twitter</option>
              <option value="linkedin">LinkedIn</option>
            </select>
            <span className="ml-2 text-sm text-slate-600 dark:text-slate-400">
              {form.platform} post
            </span>
          </div>

          <Input
            label="Content"
            value={form.content}
            onChange={handleContentChange}
            required
            className="w-full"
          />

          <div className="flex items-center gap-2 mb-4">
            <span className="text-sm text-slate-600 dark:text-slate-400">Schedule for:</span>
            <Input
              type="datetime-local"
              value={form.scheduled_at}
              onChange={handleScheduleChange}
              className="w-full"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              onClick={handleSubmit}
              className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors disabled:opacity-60"
              disabled={loading}
            >
              {loading ? 'Scheduling...' : 'Schedule Post'}
            </Button>
          </div>

          {error && (
            <div className="mt-4 bg-red-100 border border-red-200 text-red-700 px-4 py-3 rounded-md">
              <strong className="font-bold">Error:</strong> {error}
            </div>
          )}

          {success && (
            <div className="mt-4 bg-green-100 border border-green-200 text-green-700 px-4 py-3 rounded-md">
              <strong className="font-bold">Success:</strong> Post scheduled!
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
