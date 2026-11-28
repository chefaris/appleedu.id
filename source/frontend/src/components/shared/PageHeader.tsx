import type { ReactNode } from 'react'

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <section className="mb-5 flex flex-col justify-between gap-3.5 xl:flex-row xl:items-center">
      <div className="min-w-0 md:min-w-[340px] flex-1">
        {eyebrow && (
          <p className="mb-0.5 text-[10px] font-bold uppercase tracking-[.14em] text-blue-600">
            {eyebrow}
          </p>
        )}
        <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl whitespace-nowrap">{title}</h2>
        {description && <p className="mt-0.5 max-w-2xl text-xs text-slate-500 leading-normal">{description}</p>}
      </div>
      {action && <div className="max-w-full shrink-0">{action}</div>}
    </section>
  )
}
