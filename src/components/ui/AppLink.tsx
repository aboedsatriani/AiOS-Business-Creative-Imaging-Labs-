import React from 'react';

export interface AppLinkProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  href: string;
  children: React.ReactNode;
}

/**
 * Lightweight link wrapper compatible with both Vite SPA preview and future
 * Next.js `next/link` migration. Handles in-page anchor scrolling gracefully
 * without forcing full reloads on virtual routes.
 */
export function AppLink({
  href,
  onClick,
  children,
  ...rest
}: AppLinkProps) {
  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (onClick) {
      onClick(event);
    }

    if (event.defaultPrevented) {
      return;
    }

    if (href.startsWith('#')) {
      const targetId = href.slice(1);
      const targetEl = targetId ? document.getElementById(targetId) : null;
      if (targetEl) {
        event.preventDefault();
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        event.preventDefault();
      }
      return;
    }

    if (href.startsWith('/')) {
      event.preventDefault();
    }
  };

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
