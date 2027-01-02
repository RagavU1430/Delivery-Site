-- Sirunalli Seed Data: 3 Categories, 12 Homemade Products, Maker Stories & Pack Variants
-- Safe to re-run: inserts are idempotent and content updates are keyed by slug.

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
    ('Avakaya Mango Pickle', 'avakaya-mango-pickle', 249, '/images/products/avakaya-mango-pickle.jpg', 18, 'pickles-preserves'),
    ('Gongura Leaf Pickle', 'gongura-leaf-pickle', 229, '/images/products/gongura-leaf-pickle.jpg', 12, 'pickles-preserves'),
    ('Sun-Dried Lemon Pickle', 'sun-dried-lemon-pickle', 199, '/images/products/sun-dried-lemon-pickle.jpg', 25, 'pickles-preserves'),
    ('Garlic & Ginger Thokku', 'garlic-ginger-thokku', 269, '/images/products/garlic-ginger-thokku.jpg', 0, 'pickles-preserves'),

    ('Butter Murukku', 'butter-murukku', 179, '/images/products/butter-murukku.jpg', 30, 'snacks-savouries'),
    ('Ribbon Pakoda', 'ribbon-pakoda', 169, '/images/products/ribbon-pakoda.jpg', 22, 'snacks-savouries'),
    ('Roasted Seed Mixture', 'roasted-seed-mixture', 199, '/images/products/roasted-seed-mixture.jpg', 15, 'snacks-savouries'),
    ('Jaggery Sesame Laddu', 'jaggery-sesame-laddu', 219, '/images/products/jaggery-sesame-laddu.jpg', 10, 'snacks-savouries'),

    ('Idli Milagai Podi', 'idli-milagai-podi', 149, '/images/products/idli-milagai-podi.jpg', 40, 'spice-powders'),
    ('Karuveppilai Curry Leaf Podi', 'karuveppilai-curry-leaf-podi', 159, '/images/products/karuveppilai-podi.jpg', 20, 'spice-powders'),
    ('Homemade Sambar Masala', 'homemade-sambar-masala', 189, '/images/products/sambar-masala.jpg', 35, 'spice-powders'),
    ('Roasted Rasam Powder', 'roasted-rasam-powder', 179, '/images/products/rasam-powder.jpg', 28, 'spice-powders')
) as p(name, slug, price, image_url, stock, category_slug)
join public.categories c on c.slug = p.category_slug
on conflict (slug) do update
set image_url = excluded.image_url;

-- Product detail content (description, maker story, ingredients, shelf life)
update public.products p
set
  description = d.description,
  maker_story = d.maker_story,
  ingredients = d.ingredients,
  shelf_life = d.shelf_life,
  delivery_estimate = 'Dispatched in 2–3 days · Delivered in 3–7 days across India'
from (
  values
    (
      'avakaya-mango-pickle',
      'Sun-cured raw mango in cold-pressed sesame oil and a family masala.',
      'The pickle that starts every meal at home. Raw nattu mangoes are hand-cut, sun-cured and folded through cold-pressed sesame oil with our family''s forty-year-old masala.',
      'Raw mango, sesame oil, mustard, fenugreek, red chilli, turmeric, salt.',
      '12 months. Refrigerate after opening and always use a dry spoon.'
    ),
    (
      'gongura-leaf-pickle',
      'Tart gongura leaves slow-cooked with garlic and red chilli.',
      'Gongura leaves are picked at dawn, washed in small batches and slow-cooked with garlic and red chilli until the tartness settles into something deep and savoury.',
      'Gongura leaves, garlic, red chilli, sesame oil, mustard, salt.',
      '12 months. Refrigerate after opening and always use a dry spoon.'
    ),
    (
      'sun-dried-lemon-pickle',
      'Salt-cured lemons sun-dried and finished with jaggery.',
      'Lemons are salted and left to sun-dry for days, then finished with jaggery and roasted fenugreek for a pickle that is bright, mellow and endlessly useful.',
      'Lemon, jaggery, salt, fenugreek, turmeric, red chilli.',
      '12 months. Refrigerate after opening and always use a dry spoon.'
    ),
    (
      'garlic-ginger-thokku',
      'A slow-cooked ginger, garlic and tamarind thokku.',
      'A slow-cooked thokku of hand-pounded ginger, garlic and tamarind — the one we make when the kitchen needs to smell like home.',
      'Ginger, garlic, tamarind, sesame oil, red chilli, jaggery, salt.',
      '6 months. Refrigerate after opening and always use a dry spoon.'
    ),
    (
      'butter-murukku',
      'Hand-pressed butter murukku fried in small batches.',
      'Fresh butter, rice flour and a pinch of ajwain, pressed by hand and fried in small batches so every murukku stays light and crisp.',
      'Rice flour, butter, gram flour, sesame, ajwain, salt.',
      '3 weeks stored in an airtight jar.'
    ),
    (
      'ribbon-pakoda',
      'Crisp gram-flour ribbons with sesame and curry leaf.',
      'Thin ribbons of gram flour dough, seasoned with sesame and curry leaf, fried until they shatter cleanly between your fingers.',
      'Gram flour, rice flour, sesame, curry leaf, red chilli, salt, sunflower oil.',
      '3 weeks stored in an airtight jar.'
    ),
    (
      'roasted-seed-mixture',
      'A lighter, gently spiced mix of roasted seeds and nuts.',
      'A lighter mixture of roasted peanuts, chana, curry leaf and seeds, tossed with just enough spice to keep you reaching back into the jar.',
      'Peanuts, roasted chana, sesame, flax, curry leaf, red chilli, salt.',
      '3 weeks stored in an airtight jar.'
    ),
    (
      'jaggery-sesame-laddu',
      'Sesame and jaggery laddus, rolled warm — no refined sugar.',
      'Sesame seeds roasted until nutty, bound with melted jaggery and rolled while warm — no sugar, no shortcuts.',
      'Sesame seeds, jaggery, cardamom.',
      '2 weeks stored in a cool, dry place.'
    ),
    (
      'idli-milagai-podi',
      'A coarse, nutty podi for hot idlis and dosas.',
      'Chana dal, urad dal and dried red chillies roasted separately, then ground coarse with sesame oil so it clings to a hot idli.',
      'Chana dal, urad dal, red chilli, sesame, curry leaf, salt.',
      '6 months stored in an airtight jar.'
    ),
    (
      'karuveppilai-curry-leaf-podi',
      'Shade-dried curry leaves ground with dal and pepper.',
      'Curry leaves are dried in the shade to keep their colour, then ground with dal and pepper into a podi that tastes green and bright.',
      'Curry leaves, chana dal, urad dal, black pepper, cumin, salt.',
      '6 months stored in an airtight jar.'
    ),
    (
      'homemade-sambar-masala',
      'A small-batch, roasted sambar masala with real body.',
      'A balanced sambar masala, roasted and ground in small batches — coriander, chana dal, pepper and a little fenugreek for body.',
      'Coriander, chana dal, toor dal, red chilli, pepper, cumin, fenugreek, turmeric.',
      '6 months stored in an airtight jar.'
    ),
    (
      'roasted-rasam-powder',
      'Fragrant pepper-cumin rasam powder, ground fine.',
      'Peppercorns, cumin and coriander roasted until fragrant, ground fine and finished with curry leaf — a spoonful turns tamarind water into rasam.',
      'Coriander, pepper, cumin, toor dal, curry leaf, turmeric, salt.',
      '6 months stored in an airtight jar.'
    )
) as d(slug, description, maker_story, ingredients, shelf_life)
where p.slug = d.slug;

-- Pack variants. The default variant mirrors the product price.
insert into public.product_variants (product_id, label, price, stock, sort_order, is_default)
select
  p.id,
  v.label,
  v.price,
  v.stock,
  v.sort_order,
  v.is_default
from (
  values
    ('avakaya-mango-pickle', '250 g', 249, 10, 0, true),
    ('avakaya-mango-pickle', '500 g', 459, 8, 1, false),

    ('gongura-leaf-pickle', '250 g', 229, 7, 0, true),
    ('gongura-leaf-pickle', '500 g', 429, 5, 1, false),

    ('sun-dried-lemon-pickle', '250 g', 199, 15, 0, true),
    ('sun-dried-lemon-pickle', '500 g', 369, 10, 1, false),

    ('garlic-ginger-thokku', '250 g', 269, 0, 0, true),
    ('garlic-ginger-thokku', '500 g', 499, 0, 1, false),

    ('butter-murukku', '200 g', 179, 18, 0, true),
    ('butter-murukku', '400 g', 329, 12, 1, false),

    ('ribbon-pakoda', '200 g', 169, 12, 0, true),
    ('ribbon-pakoda', '400 g', 309, 10, 1, false),

    ('roasted-seed-mixture', '200 g', 199, 9, 0, true),
    ('roasted-seed-mixture', '400 g', 369, 6, 1, false),

    ('jaggery-sesame-laddu', '200 g', 219, 6, 0, true),
    ('jaggery-sesame-laddu', '400 g', 399, 4, 1, false),

    ('idli-milagai-podi', '100 g', 149, 25, 0, true),
    ('idli-milagai-podi', '250 g', 329, 15, 1, false),

    ('karuveppilai-curry-leaf-podi', '100 g', 159, 12, 0, true),
    ('karuveppilai-curry-leaf-podi', '250 g', 349, 8, 1, false),

    ('homemade-sambar-masala', '100 g', 189, 20, 0, true),
    ('homemade-sambar-masala', '250 g', 419, 15, 1, false),

    ('roasted-rasam-powder', '100 g', 179, 16, 0, true),
    ('roasted-rasam-powder', '250 g', 399, 12, 1, false)
) as v(product_slug, label, price, stock, sort_order, is_default)
join public.products p on p.slug = v.product_slug
on conflict (product_id, label) do update
set
  price = excluded.price,
  stock = excluded.stock,
  sort_order = excluded.sort_order,
  is_default = excluded.is_default;

-- Keep the product-level price/stock in sync with the pack variants:
-- price follows the default pack, stock is the total across packs.
update public.products p
set
  price = coalesce(
    (
      select v.price
      from public.product_variants v
      where v.product_id = p.id and v.is_default
      order by v.sort_order
      limit 1
    ),
    p.price
  ),
  stock = coalesce(
    (select sum(v.stock) from public.product_variants v where v.product_id = p.id),
    p.stock
  );

-- Default editable storefront content (admin can change this in Storefront tab).
insert into public.site_settings (key, value) values (
  'storefront',
  '{
    "announcementEnabled": true,
    "announcement": "Free delivery on orders over ₹499 · Made fresh in small batches",
    "heroEyebrow": "Homemade in Tamil Nadu",
    "heroTitle": "Small-batch pickles, snacks & podis",
    "heroSubtitle": "Handmade in a home kitchen with family recipes, packed with care and delivered across India.",
    "heroCtaLabel": "Shop all products",
    "heroCtaHref": "/products",
    "featuredProductIds": [],
    "footerNote": "Made in small batches, always."
  }'::jsonb
)
on conflict (key) do nothing;

-- Admin accounts are configured via ADMIN_EMAIL (primary owner) and
-- ADMIN_EMAILS (comma-separated additional admins) environment variables,
-- or added dynamically in /admin -> Admins (stored in public.admins).
