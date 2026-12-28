import { useLayoutEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';
import { routeMeta } from '../utils/seo';

/**
 * Per-navigation side effects: default page meta and scroll reset. Must render
 * before <Routes> so a page's own meta is applied after the route default.
 */
const RouteEffects = () => {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  usePageMeta(routeMeta(pathname));

  // Back/forward keeps the browser's restored position.
  useLayoutEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  return null;
};

export default RouteEffects;
