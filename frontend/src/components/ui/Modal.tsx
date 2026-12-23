import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import type { ReactNode } from 'react'
import { button } from './styles'

type Props = { title: string; onClose: () => void; children: ReactNode; narrow?: boolean }

/** A dialog over the current page. It is open for as long as it is drawn. */
export default function Modal({ title, onClose, children, narrow }: Props) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-midnight/45" />
        <Dialog.Content
          aria-describedby={undefined}
          className={`fixed top-1/2 left-1/2 z-50 max-h-[92vh] w-full -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl bg-white p-6 ${narrow ? 'max-w-[440px]' : 'max-w-[560px]'}`}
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
