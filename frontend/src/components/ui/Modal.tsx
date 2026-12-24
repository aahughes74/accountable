import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { createContext, useContext, useState, type ReactNode, type RefObject } from 'react'
import { button } from './styles'

type Props = { title: string; onClose: () => void; children: ReactNode; narrow?: boolean }

/**
 * What had the focus when the current dialog was asked for. Needed when one dialog takes over from
 * another, such as the edit form from its loading placeholder.
 */
export const Opener = createContext<RefObject<Element | null> | null>(null)

/** Radix only returns the focus to a Dialog.Trigger, and these dialogs are opened from code. */
function useReturnFocus() {
  const [before] = useState(() => document.activeElement)
  const opener = useContext(Opener)
  return (event: Event) => {
    event.preventDefault()
    const target =
      [before, opener?.current].find(
        (element): element is HTMLElement =>
          element instanceof HTMLElement && element !== document.body && element.isConnected,
      ) ?? document.querySelector('main')
    // Not out of a dialog that is still open
    const open = document.querySelector('[role="dialog"]')
    if (!open || open.contains(target)) target?.focus()
  }
}

/** A dialog over the current page. It is open for as long as it is drawn. */
export default function Modal({ title, onClose, children, narrow }: Props) {
  const returnFocus = useReturnFocus()
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-midnight/45" />
        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={returnFocus}
          className={`fixed top-1/2 left-1/2 z-50 max-h-[92vh] w-full -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl bg-panel p-6 ${narrow ? 'max-w-[440px]' : 'max-w-[560px]'}`}
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <Dialog.Title className="text-xl font-semibold">{title}</Dialog.Title>
            <Dialog.Close className={button.icon} aria-label="Close">
              <X size={18} aria-hidden="true" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
