import { createAdminClient } from "@/lib/supabase/admin";
import type { ClientPartner, ClientPartnerPortfolioItem, PortfolioItem } from "@/lib/types";
import { addClientPartner, deleteClientPartner, setClientPartnerPublished, updateClientPartner } from "../../actions";

function PortfolioSelector({ items, selectedIds = [] }: { items: PortfolioItem[]; selectedIds?: string[] }) {
  return <label className="full">Attach portfolio posts/videos<select name="portfolioItemIds" multiple size={Math.min(6, Math.max(3, items.length))} defaultValue={selectedIds}>
    {items.map(item => <option key={item.id} value={item.id}>{item.title} · {item.category}{item.published ? "" : " · Draft"}</option>)}
  </select><small>Select one or more items; use Ctrl/⌘ to select multiple.</small></label>;
}

export default async function PartnersPage() {
  const admin = createAdminClient();
  const [partnerResult, itemResult, workResult] = await Promise.all([
    admin.from("client_partners").select("*").order("partner_type").order("company_name"),
    admin.from("portfolio_items").select("*").order("created_at", { ascending: false }),
    admin.from("client_partner_portfolio_items").select("partner_id,portfolio_item_id")
  ]);
  if (partnerResult.error) throw partnerResult.error;
  if (itemResult.error) throw itemResult.error;
  if (workResult.error) throw workResult.error;
  const partners = (partnerResult.data || []) as ClientPartner[];
  const items = (itemResult.data || []) as PortfolioItem[];
  const partnerWork = (workResult.data || []) as ClientPartnerPortfolioItem[];

  return <>
    <p className="admin-section-intro">Add the company map, actual work details, and related portfolio posts/videos. Published company profiles appear on the public website.</p>
    <section className="admin-card">
      <h2>Add a developer or builder</h2>
      <form className="admin-form" action={addClientPartner}>
        <label>Company name<input name="companyName" required minLength={2} maxLength={120} placeholder="Company name"/></label>
        <label>Partner type<select name="partnerType" defaultValue="developer"><option value="developer">Real Estate Developer</option><option value="builder">Builder</option></select></label>
        <label className="full">Map location link<input name="mapUrl" type="url" placeholder="https://maps.app.goo.gl/..."/></label>
        <label className="full">Work completed<textarea name="workDetails" rows={4} maxLength={5000} placeholder={"One actual service or result per line, e.g.\nMeta Ads campaign setup\nLead generation and creative testing"}/><small>Only list work you actually completed. Each line appears as a bullet.</small></label>
        <PortfolioSelector items={items}/>
        <div className="full"><button className="btn">Add partner</button></div>
      </form>
    </section>
    <h2 className="admin-section-heading">Partner companies</h2>
    {!partners.length && <div className="admin-empty">No partner companies added yet.</div>}
    {partners.map(partner => {
      const selectedIds = partnerWork.filter(link => link.partner_id === partner.id).map(link => link.portfolio_item_id);
      return <div className="partner-admin-item" key={partner.id}>
        <div className="admin-row">
          <div style={{ minWidth: 0 }}><b>{partner.company_name}</b><p>{partner.partner_type === "developer" ? "Real Estate Developer" : "Builder"} · {partner.published ? "Visible on website" : "Hidden"} · {selectedIds.length} attached item(s)</p></div>
          <div className="admin-actions">
            <form action={async () => { "use server"; await setClientPartnerPublished(partner.id, !partner.published); }}><button className="outline-btn">{partner.published ? "Hide" : "Show"}</button></form>
            <form action={async () => { "use server"; await deleteClientPartner(partner.id); }}><button className="outline-btn danger">Delete</button></form>
          </div>
        </div>
        <details className="partner-edit">
          <summary>Edit company profile</summary>
          <form className="admin-form" action={async formData => { "use server"; await updateClientPartner(partner.id, formData); }}>
            <label>Company name<input name="companyName" defaultValue={partner.company_name} required minLength={2} maxLength={120}/></label>
            <label>Partner type<select name="partnerType" defaultValue={partner.partner_type}><option value="developer">Real Estate Developer</option><option value="builder">Builder</option></select></label>
            <label className="full">Map location link<input name="mapUrl" type="url" defaultValue={partner.map_url || ""} placeholder="https://maps.app.goo.gl/..."/></label>
            <label className="full">Work completed<textarea name="workDetails" rows={4} maxLength={5000} defaultValue={partner.work_details || ""} placeholder="One actual service or result per line"/></label>
            <PortfolioSelector items={items} selectedIds={selectedIds}/>
            <div className="full"><button className="outline-btn">Save company profile</button></div>
          </form>
        </details>
      </div>;
    })}
  </>;
}
