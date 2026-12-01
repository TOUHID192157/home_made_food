-- Home Made Food catalog seed data.
-- Safe to rerun: existing rows with matching slugs/meal ingredient positions are left unchanged.
-- This script does not create/alter tables, delete rows, or seed user grocery lists.

begin;

insert into public.meals (
  slug, title, chef, price, rating, image_url, tag, description,
  calories, protein, allergens, category, dietary, availability, nearby
)
values
  (
    'chicken-curry',
    'Slow-cooked chicken curry',
    'Asha''s Home Kitchen',
    12.50,
    4.9,
    'https://images.unsplash.com/photo-1542367592-8849eb950fd8?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=900',
    'Bestseller',
    'A comforting, slow-simmered curry prepared in a home kitchen with warm spices and a gentle coconut finish.',
    486,
    32,
    'Coconut',
    'Comfort food',
    array['High protein']::text[],
    'Available now',
    true
  ),
  (
    'vegetable-thali',
    'Garden vegetable thali',
    'Meera Patel',
    10.00,
    4.8,
    'https://images.unsplash.com/photo-1589778655375-3e622a9fc91c?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=900',
    'Vegetarian',
    'A generous seasonal plate with vegetables, rice, lentils and a small side made fresh for the day.',
    420,
    18,
    'No declared allergens',
    'Vegetarian',
    array['Vegetarian', 'High protein']::text[],
    'Available now',
    true
  ),
  (
    'rice-dhal',
    'Homestyle rice & dhal',
    'The Cozy Ladle',
    8.75,
    4.7,
    'https://images.unsplash.com/photo-1712757248842-04f6e3844374?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=900',
    'Comfort food',
    'Soft rice served with red lentils seasoned with cumin, garlic and a little fresh coriander.',
    390,
    16,
    'Cross-contact information unavailable',
    'Rice dishes',
    array['Vegetarian']::text[],
    'Pre-order',
    false
  )
on conflict (slug) do nothing;

insert into public.meal_ingredients (meal_id, sort_order, name, quantity, unit)
select meals.id, seed.sort_order, seed.name, seed.quantity, seed.unit
from (
  values
    ('chicken-curry', 0, 'Chicken', 250, 'g'),
    ('chicken-curry', 1, 'Coconut milk', 100, 'ml'),
    ('chicken-curry', 2, 'Tomatoes', 2, 'pieces'),
    ('chicken-curry', 3, 'Onion', 1, 'piece'),
    ('vegetable-thali', 0, 'Seasonal vegetables', 250, 'g'),
    ('vegetable-thali', 1, 'Brown rice', 150, 'g'),
    ('vegetable-thali', 2, 'Red lentils', 100, 'g'),
    ('vegetable-thali', 3, 'Fresh coriander', 1, 'bunch'),
    ('rice-dhal', 0, 'Brown rice', 180, 'g'),
    ('rice-dhal', 1, 'Red lentils', 150, 'g'),
    ('rice-dhal', 2, 'Garlic', 2, 'cloves'),
    ('rice-dhal', 3, 'Cumin seeds', 1, 'tsp')
) as seed(meal_slug, sort_order, name, quantity, unit)
join public.meals as meals on meals.slug = seed.meal_slug
on conflict (meal_id, sort_order) do nothing;

insert into public.grocery_products (
  slug, name, unit, price, stock_status, category, image_url, supplier, nutrition_note
)
values
  ('mutton-curry-cut', 'Mutton curry cut', '1 kg', 14.50, 'In stock', 'Meat & Poultry', 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition data incomplete'),
  ('mutton-leg-pieces', 'Mutton leg pieces', '1 kg', 16.80, 'Only 5 left', 'Meat & Poultry', 'https://images.unsplash.com/photo-1587593810167-a84920ea0781?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available'),
  ('mutton-mince', 'Mutton mince', '500 g', 8.90, 'In stock', 'Meat & Poultry', 'https://images.unsplash.com/photo-1690983320937-ca293f1d1d97?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('mutton-liver', 'Mutton liver', '500 g', 5.40, 'Unavailable', 'Meat & Poultry', 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available'),
  ('chicken-curry-cut', 'Chicken curry cut', '1 kg', 8.20, 'In stock', 'Meat & Poultry', 'https://images.unsplash.com/photo-1587593810167-a84920ea0781?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('boneless-chicken-breast', 'Boneless chicken breast', '500 g', 6.75, 'In stock', 'Meat & Poultry', 'https://images.unsplash.com/photo-1690983320937-ca293f1d1d97?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition data incomplete'),
  ('whole-chicken', 'Whole chicken', '1.2 kg', 9.80, 'Only 4 left', 'Meat & Poultry', 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('beef-stew-cut', 'Beef stew cut', '1 kg', 13.20, 'In stock', 'Meat & Poultry', 'https://images.unsplash.com/photo-1587593810167-a84920ea0781?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available'),
  ('fresh-river-fish', 'Fresh river fish', '1 kg', 10.40, 'In stock', 'Fish & Seafood', 'https://images.unsplash.com/photo-1615141982883-c7ad0e69fd62?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('salmon-fillet', 'Salmon fillet', '500 g', 12.80, 'Only 3 left', 'Fish & Seafood', 'https://images.unsplash.com/photo-1576330383200-2bf325cfec52?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available'),
  ('cleaned-prawns', 'Cleaned prawns', '500 g', 9.60, 'In stock', 'Fish & Seafood', 'https://images.unsplash.com/photo-1615141982883-c7ad0e69fd62?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition data incomplete'),
  ('organic-basmati-rice', 'Organic basmati rice', '5 kg', 8.50, 'In stock', 'Grains & Flour', 'https://images.unsplash.com/photo-1593029098077-ee36a677007c?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available'),
  ('brown-rice', 'Brown rice', '2 kg', 5.90, 'In stock', 'Grains & Flour', 'https://images.unsplash.com/photo-1621956838481-f8f616950454?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('whole-wheat-flour', 'Whole wheat flour', '2 kg', 4.60, 'In stock', 'Grains & Flour', 'https://images.unsplash.com/photo-1593029098077-ee36a677007c?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available'),
  ('rolled-oats', 'Rolled oats', '1 kg', 4.25, 'In stock', 'Grains & Flour', 'https://images.unsplash.com/photo-1621956838481-f8f616950454?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('red-lentils', 'Red lentils', '1 kg', 3.80, 'In stock', 'Pulses & Beans', 'https://images.unsplash.com/photo-1599579085809-4edbc35cee01?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition data incomplete'),
  ('chickpeas', 'Chickpeas', '1 kg', 4.20, 'In stock', 'Pulses & Beans', 'https://images.unsplash.com/photo-1705475388190-775066fd69a5?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('kidney-beans', 'Kidney beans', '1 kg', 4.40, 'In stock', 'Pulses & Beans', 'https://images.unsplash.com/photo-1599579085809-4edbc35cee01?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available'),
  ('mung-beans', 'Mung beans', '1 kg', 4.10, 'Only 6 left', 'Pulses & Beans', 'https://images.unsplash.com/photo-1705475388190-775066fd69a5?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('farm-fresh-tomatoes', 'Farm fresh tomatoes', '1 kg', 2.90, 'In stock', 'Fresh Produce', 'https://images.unsplash.com/photo-1553787434-45e1d245bfbb?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available'),
  ('red-onions', 'Red onions', '1 kg', 2.30, 'In stock', 'Fresh Produce', 'https://images.unsplash.com/photo-1592201426550-83c4be24a0a7?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition data incomplete'),
  ('fresh-ginger', 'Fresh ginger', '250 g', 1.80, 'In stock', 'Fresh Produce', 'https://images.unsplash.com/photo-1458917524587-d3236cc8c2c8?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available'),
  ('fresh-garlic', 'Fresh garlic', '250 g', 2.10, 'In stock', 'Fresh Produce', 'https://images.unsplash.com/photo-1553787434-45e1d245bfbb?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('fresh-coriander', 'Fresh coriander', '1 bunch', 1.20, 'Unavailable', 'Fresh Produce', 'https://images.unsplash.com/photo-1592201426550-83c4be24a0a7?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available'),
  ('seasonal-vegetable-box', 'Seasonal vegetable box', '4 kg', 12.50, 'In stock', 'Fresh Produce', 'https://images.unsplash.com/photo-1458917524587-d3236cc8c2c8?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('potatoes', 'Potatoes', '2 kg', 3.40, 'In stock', 'Fresh Produce', 'https://images.unsplash.com/photo-1553787434-45e1d245bfbb?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition data incomplete'),
  ('green-chilies', 'Green chilies', '200 g', 1.35, 'In stock', 'Fresh Produce', 'https://images.unsplash.com/photo-1592201426550-83c4be24a0a7?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('free-range-eggs', 'Free-range eggs', '12 pieces', 5.40, 'Unavailable', 'Dairy & Eggs', 'https://images.unsplash.com/photo-1595275522477-c3ce3ca9714b?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available'),
  ('greek-style-yogurt', 'Greek-style yogurt', '500 g', 3.75, 'In stock', 'Dairy & Eggs', 'https://images.unsplash.com/photo-1588467850695-a898367ce465?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('fresh-whole-milk', 'Fresh whole milk', '1 litre', 2.20, 'In stock', 'Dairy & Eggs', 'https://images.unsplash.com/photo-1595275522477-c3ce3ca9714b?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available'),
  ('unsalted-butter', 'Unsalted butter', '250 g', 3.90, 'Only 5 left', 'Dairy & Eggs', 'https://images.unsplash.com/photo-1588467850695-a898367ce465?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition data incomplete'),
  ('cold-pressed-mustard-oil', 'Cold-pressed mustard oil', '1 litre', 6.25, 'Only 4 left', 'Oils & Pantry', 'https://images.unsplash.com/photo-1540420828642-fca2c5c18abe?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available'),
  ('sunflower-oil', 'Sunflower oil', '1 litre', 4.80, 'In stock', 'Oils & Pantry', 'https://images.unsplash.com/photo-1540420828642-fca2c5c18abe?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('coconut-milk', 'Coconut milk', '400 ml', 2.40, 'Only 6 left', 'Oils & Pantry', 'https://images.unsplash.com/photo-1540420828642-fca2c5c18abe?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available'),
  ('ground-turmeric', 'Ground turmeric', '200 g', 2.10, 'In stock', 'Spices', 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('cumin-seeds', 'Cumin seeds', '150 g', 2.65, 'Only 3 left', 'Spices', 'https://images.unsplash.com/photo-1629649407271-2dac934c1f1b?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition data incomplete'),
  ('ground-coriander', 'Ground coriander', '200 g', 2.30, 'In stock', 'Spices', 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Home Made Essentials', 'Nutrition information available'),
  ('garam-masala', 'Garam masala', '100 g', 2.80, 'In stock', 'Spices', 'https://images.unsplash.com/photo-1629649407271-2dac934c1f1b?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=700', 'Greenfield Supply', 'Nutrition information available')
on conflict (slug) do nothing;

commit;
