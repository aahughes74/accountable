import { Loading, LoadError } from './States'
import Modal from './ui/Modal'

type Props = { title: string; failed: boolean; retry: () => void; onClose: () => void }

/** Stands in for a form until what it needs has loaded. */
export default function FormUnavailable({ title, failed, retry, onClose }: Props) {
  return (
    <Modal title={title} onClose={onClose}>
      {failed ? <LoadError what="The form" retry={retry} /> : <Loading what="the form" rows={4} />}
    </Modal>
  )
}
