// shadcn/ui's class names, restyled to the brand
const BUTTON =
  'inline-flex items-center justify-center gap-[7px] rounded-xl px-4 py-2.5 font-semibold disabled:opacity-60'

export const button = {
  main: `${BUTTON} bg-green text-midnight`,
  quiet: `${BUTTON} bg-page text-ink hover:bg-hover`,
  plain: `${BUTTON} bg-panel text-ink hover:bg-hover`,
  danger: `${BUTTON} bg-raspberry-dark text-white`,
  icon: 'inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-page hover:text-ink',
}

export const input =
  'w-full rounded-xl bg-page px-3 py-2.5 text-ink placeholder:text-muted disabled:opacity-60'

export const panel = 'rounded-3xl bg-panel p-6'

export const link = 'font-medium text-cerulean-text hover:underline'
