"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Expand, Image as ImageIcon, Play, X } from "lucide-react";
import type { PortfolioItem } from "@/lib/types";
import { track } from "@vercel/analytics";

const filters = ["All", "Real Estate Video", "BTS", "Creative Post", "Campaign"] as const;
const unsubstantiatedCampaignCaptions = new Set([
  "OUR CPC 25rs LESS then.",
  "See Our Result as per Cost",
  "OUR KPI result"
]);

function visibleDescription(item: PortfolioItem): string | null {
  const description = item.description?.trim();
  if (!description || (item.category === "Campaign" && unsubstantiatedCampaignCaptions.has(description))) return null;
  return description;
}

export default function PortfolioGrid({ items, compact = false }: { items: PortfolioItem[]; compact?: boolean }) {
  const [filter, setFilter] = useState<string>("All");
  const [selectedItem, setSelectedItem] = useState<PortfolioItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const filtered = useMemo(() => compact || filter === "All" ? items : items.filter(x => x.category === filter), [compact, filter, items]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!selectedItem || !dialog) return;

    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [selectedItem]);

  const selectedDescription=selectedItem?visibleDescription(selectedItem):null;

  return <>
    {!compact&&<div className="portfolio-tools" aria-label="Filter portfolio by category">{filters.map(f=><button key={f} type="button" aria-pressed={filter===f} className={`filter ${filter===f?"active":""}`} onClick={()=>{setFilter(f);track("portfolio_filter_select",{category:f})}}>{f}</button>)}</div>}
    <div className={`portfolio-grid${compact?" portfolio-grid-compact":""}`}>
      {filtered.length ? filtered.map(item=>{
        const description=visibleDescription(item);
        return <article className="portfolio-card" key={item.id}>
        <button className="portfolio-media portfolio-media-trigger" type="button" aria-label={`View ${item.title} in full size`} onClick={()=>{setSelectedItem(item);track("portfolio_item_open",{title:item.title,category:item.category})}}>
          {item.media_type==="video" ? <video src={item.media_url} poster={item.thumbnail_url || undefined} muted playsInline preload="metadata"/> : <img src={item.media_url} alt=""/>}
          <span className="media-type">{item.media_type==="video"?<><Play size={11} style={{display:"inline"}}/> Video</>:<><ImageIcon size={11} style={{display:"inline"}}/> Image</>}</span>
          <span className="portfolio-expand"><Expand size={16}/> View</span>
        </button>
        <div className="portfolio-copy"><small>{item.category}</small><h3>{item.title}</h3>{description && <p>{description}</p>}</div>
      </article>;
      }) : <div className="empty-state">New work is being prepared. Please check back soon.</div>}
    </div>
    {selectedItem && <dialog
      className="portfolio-dialog"
      ref={dialogRef}
      aria-labelledby="portfolio-dialog-title"
      onClose={()=>setSelectedItem(null)}
      onCancel={event=>{event.preventDefault();event.currentTarget.close()}}
      onKeyDown={event=>{if(event.key==="Escape"){event.preventDefault();event.currentTarget.close()}}}
      onClick={event=>{if(event.target===event.currentTarget)event.currentTarget.close()}}
    >
      <div className="portfolio-dialog-head">
        <div><small>{selectedItem.category}</small><h2 id="portfolio-dialog-title">{selectedItem.title}</h2></div>
        <button className="portfolio-dialog-close" type="button" aria-label="Close preview" onClick={()=>dialogRef.current?.close()}><X size={20}/></button>
      </div>
      <div className="portfolio-dialog-media">
        {selectedItem.media_type==="video"
          ? <video src={selectedItem.media_url} poster={selectedItem.thumbnail_url || undefined} controls autoPlay playsInline/>
          : <img src={selectedItem.media_url} alt={selectedItem.title}/>}
      </div>
      {selectedDescription && <p className="portfolio-dialog-description">{selectedDescription}</p>}
    </dialog>}
  </>;
}
