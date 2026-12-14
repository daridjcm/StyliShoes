export interface Product {
  id: number;
  category: string;
  name: string;
  description: string;
  price: number;
  sizes: ProductSize[];
  image_url: string;
}

export interface ProductSize {
  size: string;
  stock: number;
}

export interface ProductSizeInput {
  size: string;
  stock?: number;
}

/** Datos parciales que llegan del formulario del admin. */
export type ProductInput = {
  category?: string | null;
  name?: string | null;
  description?: string | null;
  price?: number | string | null;
  sizes?: ProductSizeInput[] | null;
  image_url?: string | null;
};
