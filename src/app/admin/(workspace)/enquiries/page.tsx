import { createAdminClient } from "@/lib/supabase/admin";
import type { Enquiry } from "@/lib/types";
import { updateEnquiryStatus } from "../../actions";

const statuses: Enquiry["status"][] = ["new", "contacted", "qualified", "closed"];

export default async function EnquiriesPage() {
  const { data, error } = await createAdminClient().from("enquiries").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  const enquiries = (data || []) as Enquiry[];

  return <>
    <p className="admin-section-intro">Website enquiries are received and saved in Supabase. This private inbox is visible only to authorized admins.</p>
    {!enquiries.length ? <div className="admin-empty">No enquiries received yet. New submissions from the website will appear here.</div> :
      <div className="enquiry-list">
        {enquiries.map(enquiry => <article className="enquiry-card" key={enquiry.id}>
          <div className="enquiry-card-head">
            <div>
              <h2>{enquiry.name}</h2>
              {enquiry.business && <p className="enquiry-business">{enquiry.business}</p>}
              <div className="enquiry-meta">
                <a href={`mailto:${enquiry.email}`}>{enquiry.email}</a>
                <a href={`tel:${enquiry.phone}`}>{enquiry.phone}</a>
                <span>{enquiry.service}</span>
                <time dateTime={enquiry.created_at}>{new Date(enquiry.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</time>
              </div>
            </div>
            <form className="enquiry-status-form" action={async formData => { "use server"; await updateEnquiryStatus(enquiry.id, formData); }}>
              <label className="sr-only" htmlFor={`enquiry-status-${enquiry.id}`}>Status for {enquiry.name}</label>
              <select id={`enquiry-status-${enquiry.id}`} name="status" defaultValue={enquiry.status}>
                {statuses.map(status => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
              </select>
              <button className="outline-btn">Save</button>
            </form>
          </div>
          {enquiry.message && <p className="enquiry-message">{enquiry.message}</p>}
        </article>)}
      </div>}
  </>;
}
