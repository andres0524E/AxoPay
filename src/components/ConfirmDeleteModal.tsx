import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';

interface ConfirmDeleteModalProps {
  open: boolean;
  itemName: string;
  itemDetail?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteModal({
  open,
  itemName,
  itemDetail,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={`¿Eliminar "${itemName}"?`}
      subtitle="Esta acción no se puede deshacer."
      maxWidthClass="max-w-sm"
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3.5 text-xs text-[var(--ink-2)]">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signal-alert)]"
            aria-hidden="true"
          />
          <div>
            <p className="font-medium text-[var(--ink)]">{itemName}</p>
            {itemDetail && <p className="mt-0.5 font-mono-num">{itemDetail}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="btn-secondary min-h-[44px] rounded-full text-sm font-medium"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] rounded-full bg-[var(--signal-alert)] text-sm font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98]"
          >
            Sí, eliminar
          </button>
        </div>
      </div>
    </Modal>
  );
}
