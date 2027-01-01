import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  /** Header content above and below the title. */
  above?: ReactNode
  below?: ReactNode
  error: string
  /** Fixed below the scrolling part. */
  footer?: ReactNode
  children: ReactNode
}

/** A fixed header, a scrolling middle and a fixed footer. Give each screen its own key. */
export function Screen({ title, above, below, error, footer, children }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  // A new screen starts at the top, with the title read out.
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])

  return (
    <>
      <header>
        {above}
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
        {below}
      </header>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <main>{children}</main>
      {footer}
    </>
  )
}

interface FileProps {
  label: string
  describedBy?: string
  onPick: (file: File) => void
}

/** A file input that looks like the big button but stays reachable by keyboard. */
export function FileButton({ label, describedBy, onPick }: FileProps) {
  return (
    <label className="go">
      {label}
      <input
        className="visually-hidden"
        type="file"
        accept=".json,application/json"
        aria-describedby={describedBy}
        onChange={(event) => {
          const input = event.currentTarget
          const file = input.files?.[0]
          // Cleared so picking the same file again still counts.
          input.value = ''
          if (file) onPick(file)
        }}
      />
    </label>
  )
}
