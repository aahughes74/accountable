// shadcn/ui's class names, restyled to the brand
const BUTTON =
  'inline-flex items-center justify-center gap-[7px] rounded-xl px-4 py-2.5 font-semibold disabled:opacity-60'

export const button = {
  main: `${BUTTON} bg-green text-midnight`,
  quiet: `${BUTTON} bg-page text-midnight hover:bg-mist`,
  plain: `${BUTTON} bg-white text-midnight hover:bg-mist`,
  danger: `${BUTTON} bg-raspberry-dark text-white`,
  icon: 'inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-page hover:text-midnight',
}

export const input =
  'w-full rounded-xl bg-page px-3 py-2.5 text-midnight placeholder:text-muted disabled:opacity-60'

export const panel = 'rounded-3xl bg-white p-6'

export const link = 'font-medium text-cerulean-dark hover:underline'
