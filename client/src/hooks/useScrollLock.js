import { useEffect } from 'react';

export default function useScrollLock(locked, mobileOnly = false) {
  useEffect(() => {
    if (!locked) return;
    const previous = document.body.style.overflow;
    const media = mobileOnly ? window.matchMedia('(max-width: 1023px)') : null;
    const sync = () => { document.body.style.overflow = media && !media.matches ? previous : 'hidden'; };
    sync();
    media?.addEventListener('change', sync);
    return () => { media?.removeEventListener('change', sync); document.body.style.overflow = previous; };
  }, [locked, mobileOnly]);
}
