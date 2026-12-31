import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Create account',
  description: 'Create a TaskLoop workspace or join your team with a join code.',
}

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children
}
