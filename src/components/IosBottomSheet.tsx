import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react';

interface IosBottomSheetProps {
  open: boolean;
  onClose: () => void;
  ariaLabelledBy?: string;
  children: ReactNode;
}

export function IosBottomSheet({ open, onClose, ariaLabelledBy, children }: IosBottomSheetProps) {
  const y = useMotionValue(0);
  const backdropOpacity = useTransform(y, [0, 340], [1, 0]);

  useEffect(() => {
    if (open) {
      y.set(0);
    }
  }, [open, y]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={ariaLabelledBy}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            pointerEvents: 'auto',
          }}
        >
          {/* Linked-opacity Backdrop */}
          <motion.div
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(0, 0, 0, 0.36)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              opacity: backdropOpacity,
            }}
          />

          {/* Draggable iOS Sheet */}
          <motion.div
            drag="y"
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0.06, bottom: 0.32 }}
            dragMomentum={false}
            style={{
              y,
              position: 'relative',
              width: 'min(100%, 440px)',
              maxHeight: '88dvh',
              borderTopLeftRadius: '30px',
              borderTopRightRadius: '30px',
              background: 'var(--bg-canvas)',
              color: 'var(--text-primary)',
              borderTop: '1px solid var(--border-glass)',
              boxShadow: '0 -12px 44px rgba(0, 0, 0, 0.24)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              touchAction: 'pan-x',
            }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.42, ease: [0.32, 0.72, 0, 1] }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 460) {
                onClose();
              } else {
                animate(y, 0, {
                  type: 'spring',
                  duration: 0.44,
                  bounce: 0.16,
                  velocity: info.velocity.y,
                });
              }
            }}
          >
            {/* iOS Grabber Handle */}
            <div style={{ padding: '10px 0 4px', display: 'flex', justifyContent: 'center', flexShrink: 0 }}>
              <div
                style={{
                  width: '38px',
                  height: '5px',
                  borderRadius: '999px',
                  background: 'light-dark(rgba(15, 23, 42, 0.18), rgba(255, 255, 255, 0.24))',
                }}
              />
            </div>

            <div style={{ overflowY: 'auto', flex: 1, overscrollBehavior: 'contain' }}>
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
