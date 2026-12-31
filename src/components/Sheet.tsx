import { useEffect, useRef, type ReactNode } from 'react';

interface Props { title: string; open: boolean; wide?: boolean; onClose: () => void; children: ReactNode }

/** 옆에서 열리는 창. 닫혀 있어도 내용이 유지되어 설정값이 사라지지 않는다. */
export function Sheet({ title, open, wide, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);
  return (
    <dialog ref={ref} className={wide ? 'sheet wide' : 'sheet'} aria-label={title} onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet-body">
        <div className="sheet-head"><h2>{title}</h2><button type="button" className="pill glass" onClick={onClose}>닫기</button></div>
        {children}
      </div>
    </dialog>
  );
}
