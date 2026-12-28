import { useEffect, useRef } from 'react';
import './Dialog.css';

/** Native modal: the browser traps focus, handles Escape and restores focus. */
const Dialog = ({ label, className, onClose, children }) => {
  const ref = useRef(null);
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);

  return (
    <dialog
      ref={ref}
      className={`dialog ${className}`}
      aria-label={label}
      onClose={onClose}
      // The dialog has no padding, so only its backdrop hits the element itself.
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
    >
      {children}
    </dialog>
  );
};

export default Dialog;
