-- Sirunalli Seed Data: 3 Categories & 12 Sample Homemade Products

insert into public.categories (name, slug) values
  ('Pickles & Preserves', 'pickles-preserves'),
  ('Snacks & Savouries', 'snacks-savouries'),
  ('Spice Powders', 'spice-powders')
on conflict (slug) do nothing;

insert into public.products (name, slug, price, image_url, stock, category_id)
select
  p.name,
  p.slug,
  p.price,
  p.image_url,
  p.stock,
  c.id
from (
  values
    ('Avakaya Mango Pickle', 'avakaya-mango-pickle', 249, '/images/products/avakaya-mango-pickle.svg', 18, 'pickles-preserves'),
    ('Gongura Leaf Pickle', 'gongura-leaf-pickle', 229, '/images/products/gongura-leaf-pickle.svg', 12, 'pickles-preserves'),
    ('Sun-Dried Lemon Pickle', 'sun-dried-lemon-pickle', 199, '/images/products/sun-dried-lemon-pickle.svg', 25, 'pickles-preserves'),
    ('Garlic & Ginger Thokku', 'garlic-ginger-thokku', 269, '/images/products/garlic-ginger-thokku.svg', 0, 'pickles-preserves'),

    ('Butter Murukku', 'butter-murukku', 179, '/images/products/butter-murukku.svg', 30, 'snacks-savouries'),
    ('Ribbon Pakoda', 'ribbon-pakoda', 169, '/images/products/ribbon-pakoda.svg', 22, 'snacks-savouries'),
    ('Roasted Seed Mixture', 'roasted-seed-mixture', 199, '/images/products/roasted-seed-mixture.svg', 15, 'snacks-savouries'),
    ('Jaggery Sesame Laddu', 'jaggery-sesame-laddu', 219, '/images/products/jaggery-sesame-laddu.svg', 10, 'snacks-savouries'),

    ('Idli Milagai Podi', 'idli-milagai-podi', 149, '/images/products/idli-milagai-podi.svg', 40, 'spice-powders'),
    ('Karuveppilai Curry Leaf Podi', 'karuveppilai-curry-leaf-podi', 159, '/images/products/karuveppilai-podi.svg', 20, 'spice-powders'),
    ('Homemade Sambar Masala', 'homemade-sambar-masala', 189, '/images/products/sambar-masala.svg', 35, 'spice-powders'),
    ('Roasted Rasam Powder', 'roasted-rasam-powder', 179, '/images/products/rasam-powder.svg', 28, 'spice-powders')
) as p(name, slug, price, image_url, stock, category_slug)
join public.categories c on c.slug = p.category_slug
on conflict (slug) do nothing;
