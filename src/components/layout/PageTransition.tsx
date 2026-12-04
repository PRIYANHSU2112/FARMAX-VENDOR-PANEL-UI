import * as m from 'framer-motion/m';
import { useEffect } from 'react';
import { useLocation, useOutlet } from 'react-router';

/**
 * The new page slides in at once (it never waits for the old one to leave); scroll back to the top on
 * every navigation.
 */
export function PageTransition() {
  const location = useLocation();
  const outlet = useOutlet();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);

  return (
    <m.div
      key={location.pathname}
      // Never fully invisible: the page is readable even before the animation code has loaded.
      initial={{ opacity: 0.35, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
    >
      {outlet}
    </m.div>
  );
}
