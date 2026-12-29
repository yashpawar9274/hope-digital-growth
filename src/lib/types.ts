export type PortfolioItem = {
  id: string; title: string; slug: string; description: string | null;
  category: "Real Estate Video" | "BTS" | "Creative Post" | "Campaign" | "Other";
  media_type: "image" | "video"; media_url: string; thumbnail_url: string | null;
  featured: boolean; published: boolean; sort_order: number; created_at: string;
};

export type ClientPartner = {
  id: string;
  company_name: string;
  partner_type: "developer" | "builder";
  published: boolean;
  map_url: string | null;
  work_details: string | null;
  created_at: string;
};

export type ClientPartnerPortfolioItem = {
  partner_id: string;
  portfolio_item_id: string;
};

export type Enquiry = {
  id: string;
  name: string;
  business: string;
  email: string;
  phone: string;
  service: string;
  message: string | null;
  status: "new" | "contacted" | "qualified" | "closed";
  created_at: string;
};
