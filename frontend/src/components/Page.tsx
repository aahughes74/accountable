import type { ReactNode } from 'react'

export default function Page({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <>
      <h1 className="mb-5 text-[26px] leading-tight font-semibold tracking-tight">{title}</h1>
      {children}
    </>
  )
}
