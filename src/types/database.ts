export type QuoteStatus = "draft" | "sent" | "approved" | "rejected";

export type QuoteItemCategory = "mao_de_obra" | "material" | "despesas";

export interface CompanyProfile {
  id: string;
  company_name: string;
  document: string;
  phone: string;
  email: string;
  address: string;
  pix_key?: string | null;
  updated_at?: string;
}

export interface Client {
  id: string;
  user_id?: string;
  name: string;
  email: string;
  phone: string;
  document: string;
  address: string;
  notes: string;
  created_at: string;
}

export interface CatalogItem {
  id: string;
  user_id?: string;
  name: string;
  description: string;
  unit: string;
  unit_price: number;
  category: string;
  created_at: string;
}

export interface QuoteItem {
  id?: string;
  quote_id?: string;
  description: string;
  specification?: string | null;
  category: QuoteItemCategory;
  unit: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  position: number;
}

export interface Quote {
  id: string;
  user_id?: string;
  client_id: string | null;
  client_name?: string | null;
  client_phone?: string | null;
  quote_number: string;
  title: string;
  status: QuoteStatus;
  discount_percent: number;
  total_amount: number;
  valid_until: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
  client?: Client | null;
  items?: QuoteItem[];
}
