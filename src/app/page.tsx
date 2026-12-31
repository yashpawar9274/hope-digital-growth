import { ArrowUpRight, Target, ChartNoAxesCombined, Search, Video, Megaphone, Layers3, Check, MapPin, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { ClientPartner, ClientPartnerPortfolioItem, PortfolioItem } from "@/lib/types";
import PortfolioGrid from "@/components/PortfolioGrid";
import ChatWidget from "@/components/ChatWidget";
import LeadForm from "@/components/LeadForm";
import MobileNav from "@/components/MobileNav";
import TrackedLink from "@/components/TrackedLink";

const services = [
  {title:"Meta Advertising",status:"Available now",description:"Strategy and management for Facebook and Instagram campaigns, with audience testing and performance reviews.",icon:Target},
  {title:"Google Ads",status:"Coming soon",description:"Search-led campaigns designed to connect businesses with high-intent audiences.",icon:Search},
  {title:"YouTube Ads",status:"Coming soon",description:"Video advertising strategies for awareness, consideration and reach.",icon:Video},
  {title:"Creative Post Design",status:"Coming soon",description:"Social-first visual content and campaign creative for brands and businesses.",icon:Layers3},
  {title:"Video Shoot & Production",status:"Coming soon",description:"On-location shoots and short-form video production for future service launches.",icon:Megaphone},
  {title:"Performance Review",status:"Part of our process",description:"Clear campaign reviews, practical insights and decisions guided by performance.",icon:ChartNoAxesCombined}
];
export const revalidate = 0;

type ClientPartnerWithWork = ClientPartner & { workItems: PortfolioItem[] };

export default async function Home() {
  let work:PortfolioItem[]=[];
  let partners:ClientPartnerWithWork[]=[];
  try {
    const supabase=await createClient();
    const {data}=await supabase.from("portfolio_items").select("*").eq("published",true).order("featured",{ascending:false}).order("sort_order",{ascending:true}).order("created_at",{ascending:false});
    work=(data||[]) as PortfolioItem[];
    const {data:partnerData,error:partnerError}=await supabase.from("client_partners").select("*").eq("published",true).order("partner_type").order("company_name");
    if(partnerError)console.error("Could not load published client partners.",partnerError);
    if(!partnerError&&partnerData?.length){
      const loadedPartners=partnerData as ClientPartner[];
      const {data:partnerLinks,error:linksError}=await supabase.from("client_partner_portfolio_items").select("partner_id,portfolio_item_id").in("partner_id",loadedPartners.map(partner=>partner.id)).order("sort_order");
      if(linksError)console.error("Could not load partner portfolio links.",linksError);
      const links=(partnerLinks||[]) as ClientPartnerPortfolioItem[];
      const linkedIds=[...new Set(links.map(link=>link.portfolio_item_id))];
      let linkedItems:PortfolioItem[]=[];
      if(linkedIds.length){
        const {data:linkedData,error:linkedError}=await supabase.from("portfolio_items").select("*").in("id",linkedIds).eq("published",true);
        if(linkedError)console.error("Could not load published partner portfolio items.",linkedError);
        linkedItems=(linkedData||[]) as PortfolioItem[];
      }
      const itemsById=new Map(linkedItems.map(item=>[item.id,item]));
      partners=loadedPartners.map(partner=>({
        ...partner,
        workItems:links.filter(link=>link.partner_id===partner.id).map(link=>itemsById.get(link.portfolio_item_id)).filter((item):item is PortfolioItem=>Boolean(item))
      }));
    }
  } catch { /* Empty portfolio is a valid first-run state. */ }
  const developers=partners.filter(partner=>partner.partner_type==="developer");
  const builders=partners.filter(partner=>partner.partner_type==="builder");
  const partnerCount=new Set(partners.map(partner=>partner.company_name.trim().toLocaleLowerCase())).size;
  return <>
    <header className="site-nav"><div className="container" style={{display:"flex",alignItems:"center",justifyContent:"space-between",height:"100%"}}>
      <a className="logo" href="#">HOPE <span>DIGITAL GROWTH</span></a>
      <nav className="navlinks" aria-label="Main navigation">
        <TrackedLink href="#about" eventName="navigation_click" eventProperties={{ destination: "about", viewport: "desktop" }}>About</TrackedLink>
        <TrackedLink href="#services" eventName="navigation_click" eventProperties={{ destination: "services", viewport: "desktop" }}>Services</TrackedLink>
        {partners.length>0&&<TrackedLink href="#partners" eventName="navigation_click" eventProperties={{ destination: "partners", viewport: "desktop" }}>Work with</TrackedLink>}
        <TrackedLink href="#work" eventName="navigation_click" eventProperties={{ destination: "work", viewport: "desktop" }}>Our Work</TrackedLink>
        <TrackedLink href="#contact" eventName="navigation_click" eventProperties={{ destination: "contact", viewport: "desktop" }}>Contact</TrackedLink>
      </nav>
      <MobileNav showPartners={partners.length>0}/>
      <TrackedLink className="btn" href="#contact" eventName="cta_click" eventProperties={{ placement: "header" }}>Let's talk <ArrowUpRight size={15}/></TrackedLink>
    </div></header>
    <main>
      <section className="container hero">
        <div><div className="eyebrow">Digital strategy · Meta advertising</div><h1>Good marketing.<br/><em>Thoughtful growth.</em></h1>
          <p>We help businesses reach the right people through considered Facebook and Instagram advertising — from campaign strategy to continuous optimisation.</p>
          <div className="hero-actions">
            <TrackedLink className="btn" href="#contact" eventName="cta_click" eventProperties={{ placement: "hero_contact" }}>Discuss your campaign <ArrowUpRight size={15}/></TrackedLink>
            <TrackedLink className="btn btn-light" href="#work" eventName="cta_click" eventProperties={{ placement: "hero_work" }}>Explore our work</TrackedLink>
          </div>
          <p style={{fontSize:11,marginTop:25}}>Audience-led strategy <span style={{color:"var(--accent)"}}>·</span> Transparent reporting <span style={{color:"var(--accent)"}}>·</span> Continuous improvement</p>
        </div>
        <div className="hero-art"><div className="art-orbit"/><div className="art-card main"><div><small>HOPE / HOW WE WORK</small><h3>Clarity before<br/>campaigns.</h3><p>Every campaign starts with the business goal, the audience and the message.</p></div><div className="art-stats"><div className="art-stat"><b>01</b><span>Understand</span></div><div className="art-stat"><b>02</b><span>Reach</span></div><div className="art-stat"><b>03</b><span>Improve</span></div></div></div></div>
      </section>
      <section className="section" id="about"><div className="container split">
        <div className="section-head"><div className="eyebrow">About HOPE</div><h2>Marketing built around the business, not the buzzwords.</h2><p>HOPE Digital Growth takes a practical approach to paid social. We focus on clear objectives, relevant audiences and meaningful campaign learning.</p></div>
        <div className="feature-list">{[{t:"Start with the objective",d:"Understand what the business needs the campaign to achieve."},{t:"Reach relevant audiences",d:"Build targeting around location, intent and the offer."},{t:"Test with purpose",d:"Learn from creative, message and audience variations."},{t:"Improve continuously",d:"Review performance and make considered adjustments."}].map((x,i)=><div className="feature" key={x.t}><Check size={17} color="var(--accent)"/><b>{x.t}</b><p>{x.d}</p></div>)}</div>
      </div></section>
      <section className="section" id="services"><div className="container"><div className="section-head"><div className="eyebrow">What we do</div><h2>Focused services. A clear process.</h2><p>Meta advertising is our active service. Additional capabilities will be introduced as they are ready.</p></div>
        <div className="service-grid">{services.map(s=>{const Icon=s.icon;const soon=s.status==="Coming soon";return <article className="service-card" key={s.title}><div className="service-icon"><Icon size={21}/></div><span className={`pill ${soon?"soon":""}`}>{s.status}</span><h3>{s.title}</h3><p>{s.description}</p></article>})}</div>
      </div></section>
      {partners.length>0&&<section className="section" id="partners"><div className="container">
        <div className="section-head"><div className="eyebrow">Work with</div><h2>Real estate developers and builders we’ve worked with.</h2><p>Our growing relationships across real estate.</p></div>
        <div className="partner-summary"><div className="partner-total"><b>{partnerCount}</b><span>Partner {partnerCount===1?"company":"companies"}</span></div></div>
        <div className="partner-groups">
          {developers.length>0&&<section className="partner-group"><div className="partner-group-head"><h3>Real Estate Developers</h3><span>{developers.length} {developers.length===1?"developer":"developers"}</span></div><div className="partner-profiles">{developers.map(partner=><article className="partner-profile" key={partner.id}>
            <div className="partner-profile-head"><div><h4>{partner.company_name}</h4><span>Real Estate Developer</span></div>{partner.map_url&&<TrackedLink className="partner-map-link" href={partner.map_url} target="_blank" rel="noopener noreferrer" eventName="partner_map_click" eventProperties={{partner_type:"developer"}}><MapPin size={14}/> View map <ExternalLink size={13}/></TrackedLink>}</div>
            {partner.work_details&&<div className="partner-work-details"><h5>Work completed</h5><ul>{partner.work_details.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map((line,index)=><li key={`${partner.id}-detail-${index}`}>{line.replace(/^[-•]\s*/,"")}</li>)}</ul></div>}
            {partner.workItems.length>0&&<div className="partner-attached-work"><h5>Selected work</h5><PortfolioGrid items={partner.workItems} compact/></div>}
          </article>)}</div></section>}
          {builders.length>0&&<section className="partner-group"><div className="partner-group-head"><h3>Builders</h3><span>{builders.length} {builders.length===1?"builder":"builders"}</span></div><div className="partner-profiles">{builders.map(partner=><article className="partner-profile" key={partner.id}>
            <div className="partner-profile-head"><div><h4>{partner.company_name}</h4><span>Builder</span></div>{partner.map_url&&<TrackedLink className="partner-map-link" href={partner.map_url} target="_blank" rel="noopener noreferrer" eventName="partner_map_click" eventProperties={{partner_type:"builder"}}><MapPin size={14}/> View map <ExternalLink size={13}/></TrackedLink>}</div>
            {partner.work_details&&<div className="partner-work-details"><h5>Work completed</h5><ul>{partner.work_details.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map((line,index)=><li key={`${partner.id}-detail-${index}`}>{line.replace(/^[-•]\s*/,"")}</li>)}</ul></div>}
            {partner.workItems.length>0&&<div className="partner-attached-work"><h5>Selected work</h5><PortfolioGrid items={partner.workItems} compact/></div>}
          </article>)}</div></section>}
        </div>
      </div></section>}
      <section className="section" id="work"><div className="container"><div className="section-head"><div className="eyebrow">Selected work</div><h2>Ideas, content and campaigns in action.</h2><p>Explore real estate videos, behind-the-scenes moments, creative posts and campaign work shared by the HOPE team.</p></div>
        <PortfolioGrid items={work}/>
      </div></section>
      <section className="section" id="contact"><div className="container contact-panel"><div><div className="eyebrow">Start a conversation</div><h2>Have a growth goal<br/>in mind?</h2><p>Tell us about your business and what you want to achieve. We’ll help you understand whether Meta Ads is the right next step.</p><p className="contact-email">Prefer email? <a href="mailto:hopedigitalgrowth@gmail.com">hopedigitalgrowth@gmail.com</a></p></div><div style={{width:"min(470px,100%)",background:"var(--white)",color:"var(--ink)",padding:22,borderRadius:24}}><LeadForm/></div></div></section>
    </main>
    <footer className="container footer"><span>© {new Date().getFullYear()} HOPE Digital Growth. All rights reserved.</span><span>Meta Advertising · Strategy · Optimisation</span><a href="mailto:hopedigitalgrowth@gmail.com">hopedigitalgrowth@gmail.com</a><a href="/privacy">Privacy notice</a><a href="/admin/login">Admin</a></footer>
    <ChatWidget/>
  </>;
}
