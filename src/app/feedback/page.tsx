import type { Metadata } from 'next'
import FeedbackForm from '@/components/feedback/FeedbackForm'
import { getTranslator } from '@/lib/i18n-server'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator()
  return { title: t('Beri Masukan — VRASS') }
}

export default function FeedbackPage() {
  return <FeedbackForm />
}
