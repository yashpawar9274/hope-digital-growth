import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ClientPartner, Enquiry, PortfolioItem } from "@/lib/types";

export default async function AdminDashboard() {
  const admin = createAdminClient();
  const [portfolioResult, enquiryResult, partnerResult] = await Promise.all([
    admin.from("portfolio_items").select("*").order("created_at", { ascending: false }),
    admin.from("enquiries").select("id,status,created_at").order("created_at", { ascending: false }),
    admin.from("client_partners").select("id,published")
  ]);
  if (portfolioResult.error) throw portfolioResult.error;
  if (enquiryResult.error) throw enquiryResult.error;
  if (partnerResult.error) throw partnerResult.error;

  const portfolio = (portfolioResult.data || []) as PortfolioItem[];
  const enquiries = (enquiryResult.data || []) as Pick<Enquiry, "id" | "status" | "created_at">[];
  const partners = (partnerResult.data || []) as Pick<ClientPartner, "id" | "published">[];
  const stats = [
    { href: "/admin/portfolio", label: "Portfolio posts", value: portfolio.length, detail: `${portfolio.filter(item => item.published).length} published` },
    { href: "/admin/enquiries", label: "Enquiries", value: enquiries.length, detail: `${enquiries.filter(item => item.status === "new").length} new` },
    { href: "/admin/partners", label: "Developers & builders", value: partners.length, detail: `${partners.filter(partner => partner.published).length} visible on website` }
  ];

  return <>
    <p className="admin-section-intro">Manage the work, companies, and enquiries from one place. Choose a section to review or update its content.</p>
    <div className="admin-overview-links">
      {stats.map(stat => <Link className="admin-overview-link" href={stat.href} key={stat.href}>
        <span>{stat.label}</span><b>{stat.value}</b><span>{stat.detail}</span>
      </Link>)}
      <Link className="admin-overview-link" href="/admin/assistant">
        <span>AI content assistant</span><b>Gemini</b><span>Manage content with confirmed actions</span>
      </Link>
    </div>
    <section className="admin-card" style={{ marginTop: 22 }}>
      <h2>Where enquiries appear</h2>
      <p>Every submitted website enquiry is stored in Supabase and shown in the Enquiries section. Open the inbox to review contact details, read the message, and update its status.</p>
      <Link className="btn" href="/admin/enquiries">Open enquiries</Link>
    </section>
  </>;
}
