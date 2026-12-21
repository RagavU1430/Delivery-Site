export interface Profile {
  id: string;
  full_name: string;
  email: string;
  mobile: string | null;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  price: number;
  image_url: string;
  stock: number;
  category_id: string;
  created_at: string;
}
