import type { MetadataRoute } from 'next'

// Every workspace screen sits behind sign-in, so nothing should be indexed.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', disallow: '/' }],
  }
}
