import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { applyMeta } from '../utils/seo';

/**
 * Set title, description, canonical and social tags for the current page.
 * Does nothing until `title` is known, so the route default stays meanwhile.
 */
export const usePageMeta = ({ title, description, image, noindex }) => {
  const { pathname } = useLocation();
  useEffect(() => {
    if (title) applyMeta({ title, description, image, noindex }, pathname);
  }, [title, description, image, noindex, pathname]);
};
