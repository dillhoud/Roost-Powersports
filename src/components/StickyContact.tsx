"use client";

import { useEffect, useState } from "react";

/** Phones: a "Contact dealer" button pinned to the bottom, hidden while the contact form itself is on screen. */
export function StickyContact() {
  const [show, setShow] = useState(true);
  useEffect(() => {
    const form = document.getElementById("contact");
    if (!form || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting), { rootMargin: "0px 0px -80px 0px" });
    io.observe(form);
    return () => io.disconnect();
  }, []);
  if (!show) return null;
  return (
    <a href="#contact" className="btn-primary fixed inset-x-4 bottom-4 z-30 shadow-lg shadow-black/50 lg:hidden">
      Contact dealer
    </a>
  );
}
