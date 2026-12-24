'use client'

import { useEffect } from 'react'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main
      className="avatar-load-placeholder"
      role="alert"
      style={{ position: 'fixed' }}
    >
      <div
        style={{
          display: 'grid',
          justifyItems: 'center',
          gap: '.7rem',
          maxWidth: '22rem',
          padding: '0 1rem',
          textAlign: 'center',
        }}
      >
        <span>Something went wrong while showing this page.</span>

        <button
          type="button"
          className="voice-input"
          style={{
            minHeight: 34,
            background: 'var(--lime)',
            color: 'var(--primary)',
          }}
          onClick={() => reset()}
        >
          Try again
        </button>
      </div>
    </main>
  )
}
