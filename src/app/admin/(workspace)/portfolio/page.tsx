import { createAdminClient } from "@/lib/supabase/admin";
import type { PortfolioItem } from "@/lib/types";
import { deletePortfolio, togglePublished, updatePortfolio } from "../../actions";
import UploadForm from "../../upload-form";

export default async function PortfolioPage() {
  const { data, error } = await createAdminClient().from("portfolio_items").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  const items = (data || []) as PortfolioItem[];

  return <>
    <p className="admin-section-intro">Upload real estate videos, BTS clips, creative posts, or campaign examples. Videos are stored in Supabase Storage.</p>
    <section className="admin-card"><h2>Add work to your portfolio</h2><UploadForm/></section>
    <h2 className="admin-section-heading">Portfolio library ({items.length})</h2>
    {!items.length && <div className="admin-empty">No work uploaded yet.</div>}
    {items.map(item => <div className="admin-row" key={item.id}>
      <div style={{ minWidth: 0 }}><b>{item.title}</b><p>{item.category} · {item.media_type} · {item.published ? "Published" : "Draft"} {item.featured ? "· Featured" : ""}</p></div>
      <div className="admin-actions">
        <form action={async () => { "use server"; await togglePublished(item.id, !item.published); }}><button className="outline-btn">{item.published ? "Unpublish" : "Publish"}</button></form>
        <form action={async () => { "use server"; await deletePortfolio(item.id); }}><button className="outline-btn danger">Delete</button></form>
      </div>
      <details style={{ margin: "0 0 12px 0", paddingBottom: 12, borderBottom: "1px solid var(--line)" }}>
        <summary style={{ cursor: "pointer", fontSize: 12, color: "var(--accent)" }}>Edit project details</summary>
        <form className="admin-form" action={async formData => { "use server"; await updatePortfolio(item.id, formData); }}>
          <label>Title<input name="title" defaultValue={item.title} required maxLength={120}/></label>
          <label>Category<select name="category" defaultValue={item.category}>{["Real Estate Video", "BTS", "Creative Post", "Campaign", "Other"].map(category => <option key={category}>{category}</option>)}</select></label>
          <label className="full">Description<textarea name="description" rows={2} defaultValue={item.description || ""}/></label>
          <label><input type="checkbox" name="featured" defaultChecked={item.featured}/> Featured project</label>
          <div><button className="outline-btn">Save changes</button></div>
        </form>
      </details>
    </div>)}
  </>;
}
