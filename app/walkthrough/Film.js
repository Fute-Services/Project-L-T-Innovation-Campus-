'use client';
import {useEffect, useRef} from 'react';

/* Starts the film as soon as the page opens. Coming from a nav click the browser allows sound;
   on a direct load/refresh it blocks audible autoplay, so fall back to muted playback. */
export default function Film({src}) {
  const ref = useRef(null);
  useEffect(() => {
    const v = ref.current;
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
  }, []);
  return <video ref={ref} src={src} controls playsInline preload="auto" />;
}
