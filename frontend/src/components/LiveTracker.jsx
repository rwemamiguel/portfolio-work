import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { closeVisitorSocket, getVisitorSocket } from '../lib/socket.js';
import { trackEvent } from '../lib/track.js';

/**
 * Renders nothing.
 * - Sends one anonymous page-view event per route change over HTTP (server-signed visitor cookie).
 * - Keeps the visitor's live presence path updated over Socket.IO (the admin "being viewed now" panel).
 * - Reports clicks on elements carrying data-track="label" (optional data-track-type="resume_download" etc.).
 */
export default function LiveTracker() {
  const { pathname } = useLocation();
  const onAdmin = pathname.startsWith('/admin');

  useEffect(function () {
    if (onAdmin) {
      closeVisitorSocket(); // never count an admin tab as a public visitor
      return undefined;
    }

    trackEvent({ type: 'pageview', path: pathname, label: '' });

    const socket = getVisitorSocket();
    function sendPresence() {
      socket.emit('page:view', { path: pathname });
    }
    if (socket.connected) sendPresence();
    socket.on('connect', sendPresence);
    return function () {
      socket.off('connect', sendPresence);
    };
  }, [pathname, onAdmin]);

  useEffect(function () {
    if (onAdmin) return undefined;
    function onClick(event) {
      const target = event.target && event.target.closest ? event.target.closest('[data-track]') : null;
      if (!target) return;
      const label = target.getAttribute('data-track') || '';
      const type = target.getAttribute('data-track-type') || 'click';
      trackEvent({ type: type, label: label, path: window.location.pathname });
    }
    document.addEventListener('click', onClick);
    return function () {
      document.removeEventListener('click', onClick);
    };
  }, [onAdmin]);

  return null;
}
