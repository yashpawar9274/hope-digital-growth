"use client";

import { useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { track } from "@vercel/analytics";

const links = [
  { href: "#about", label: "About" },
  { href: "#services", label: "Services" },
  { href: "#partners", label: "Work with" },
  { href: "#work", label: "Our Work" },
  { href: "#contact", label: "Contact" }
];

export default function MobileNav({ showPartners }: { showPartners: boolean }) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const visibleLinks = showPartners ? links : links.filter(link => link.href !== "#partners");

  function navigate(destination: string) {
    track("navigation_click", { destination, viewport: "mobile" });
    setOpen(false);
  }

  return <div className="mobile-nav">
    <button
      ref={toggleRef}
      className="mobile-nav-toggle"
      type="button"
      aria-label={open ? "Close navigation" : "Open navigation"}
      aria-expanded={open}
      aria-controls="mobile-navigation"
      onClick={() => setOpen(value => !value)}
    >
      {open ? <X size={20}/> : <Menu size={20}/>}
    </button>
    <nav
      className="mobile-nav-panel"
      id="mobile-navigation"
      aria-label="Mobile navigation"
      hidden={!open}
      onKeyDown={event => {
        if (event.key === "Escape") {
          setOpen(false);
          toggleRef.current?.focus();
        }
      }}
    >
      {visibleLinks.map(link => <a key={link.href} href={link.href} onClick={() => navigate(link.label)}>{link.label}</a>)}
    </nav>
  </div>;
}
