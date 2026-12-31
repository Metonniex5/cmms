import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Reset password',
  description: 'Request a link to reset your TaskLoop password.',
}

export default function ForgotPasswordLayout({ children }: { children: React.ReactNode }) {
  return children
}
