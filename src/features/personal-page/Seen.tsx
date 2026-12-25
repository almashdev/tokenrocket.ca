'use client'

import { useEffect } from 'react'

export function Seen({ handle }: { handle: string }) {
  useEffect(() => { fetch(`/p/${handle}/seen`, { method: 'POST', keepalive: true }).catch(() => {}) }, [handle])
  return null
}
