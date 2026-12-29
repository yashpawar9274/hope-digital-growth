"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { signOut } from "./actions";
import { ArrowUpRight, BriefcaseBusiness, Building2, ClipboardList, LayoutDashboard, LogOut, Sparkles } from "lucide-react";

const sections = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/enquiries", label: "Enquiries", icon: ClipboardList },
  { href: "/admin/partners", label: "Partners", icon: Building2 },
  { href: "/admin/portfolio", label: "Portfolio", icon: BriefcaseBusiness },
  { href: "/admin/assistant", label: "Gemini assistant", icon: Sparkles }
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const current = sections.find(section => section.href === pathname) || sections[0];

  return <div className="admin-workspace">
    <aside className="admin-sidebar">
      <Link className="logo admin-brand" href="/">HOPE <span>DIGITAL GROWTH</span></Link>
      <div className="admin-sidebar-caption">WORKSPACE</div>
      <nav className="admin-nav" aria-label="Admin sections">
        {sections.map(section => {
          const Icon = section.icon;
          const active = pathname === section.href;
          return <Link key={section.href} className={`admin-nav-link${active ? " active" : ""}`} href={section.href} aria-current={active ? "page" : undefined}>
            <Icon size={17}/><span>{section.label}</span>
          </Link>;
        })}
      </nav>
      <div className="admin-sidebar-bottom">
        <Link className="admin-nav-link" href="/"><ArrowUpRight size={17}/><span>View website</span></Link>
        <form action={signOut}><button className="admin-nav-link" type="submit"><LogOut size={17}/><span>Sign out</span></button></form>
      </div>
    </aside>
    <main className="admin-main">
      <header className="admin-page-header">
        <div><small>HOPE DIGITAL GROWTH</small><h1>{current.label}</h1></div>
      </header>
      <div className="admin-section-content">{children}</div>
    </main>
  </div>;
}
