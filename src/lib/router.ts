import { useEffect, useState } from 'react';

export function navigate(path: string) {
  if (window.location.pathname === path) return;
  window.history.pushState({}, '', path);
  // Use the window's own constructors: a bare `new Event(...)` from Node's
  // global scope is not accepted by every environment's dispatchEvent.
  const EventCtor = typeof PopStateEvent === 'function' ? PopStateEvent : window.Event;
  window.dispatchEvent(new EventCtor('popstate'));
}

export function usePathname() {
  const [pathname, setPathname] = useState(() => window.location.pathname);
  useEffect(() => {
    const onChange = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onChange);
    return () => window.removeEventListener('popstate', onChange);
  }, []);
  return pathname;
}

export function matchRoom(pathname: string) {
  const match = /^\/room\/([^/]+)\/?$/.exec(pathname);
  return match ? decodeURIComponent(match[1]) : null;
}
