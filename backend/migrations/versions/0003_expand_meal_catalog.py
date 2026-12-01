"""Add more ready-to-order meals to the marketplace catalog."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
from uuid import UUID

revision = "0003_expand_meal_catalog"
down_revision = "0002_marketplace_api"
branch_labels = None
depends_on = None

MEALS = [
    ("6b9d62b1-1e61-4d84-92bd-4dc7c4c3a001", "beef-tehari", "Dhaka-style beef tehari", "Comfort food", 13.50, "Beef", "Slow-braised beef with fragrant rice and warm spices.", 610, 32, "Dairy", ["High protein"], "photo-1565299624946-b28f40a0ae38"),
    ("6b9d62b1-1e61-4d84-92bd-4dc7c4c3a002", "chicken-biryani", "Home-style chicken biryani", "Comfort food", 12.00, "Popular", "Layered basmati rice, tender chicken, and a gentle blend of whole spices.", 570, 29, "Dairy", ["High protein"], "photo-1589302168068-964664d93dc0"),
    ("6b9d62b1-1e61-4d84-92bd-4dc7c4c3a003", "spinach-paneer-bowl", "Spinach and paneer bowl", "Vegetarian", 10.50, "Vegetarian", "Creamy spinach and golden paneer served with cumin rice.", 430, 21, "Milk", ["Vegetarian", "High protein"], "photo-1631452180519-c014fe946bc7"),
    ("6b9d62b1-1e61-4d84-92bd-4dc7c4c3a004", "masoor-dal-rice", "Masoor dal with steamed rice", "Vegetarian", 7.50, "Comfort food", "Red lentils simmered with tomato, garlic, and a light tempering.", 390, 16, "None declared", ["Vegetarian"], "photo-1547592180-85f173990554"),
    ("6b9d62b1-1e61-4d84-92bd-4dc7c4c3a005", "chicken-khichuri", "Chicken khichuri", "Rice dishes", 9.75, "Hearty", "Comforting rice and lentils cooked together with chicken and seasonal vegetables.", 480, 25, "None declared", ["High protein"], "photo-1512058564366-18510be2db19"),
    ("6b9d62b1-1e61-4d84-92bd-4dc7c4c3a006", "vegetable-pulao", "Garden vegetable pulao", "Vegetarian", 8.25, "Vegetarian", "Lightly spiced rice with carrots, peas, and fresh herbs.", 360, 10, "None declared", ["Vegetarian"], "photo-1512621776951-a57141f2eefd"),
    ("6b9d62b1-1e61-4d84-92bd-4dc7c4c3a007", "chickpea-curry", "Chickpea curry and rice", "Vegetarian", 8.50, "Plant-based", "Slow-cooked chickpeas in a bright tomato and ginger sauce.", 410, 17, "None declared", ["Vegetarian", "High protein"], "photo-1547592180-85f173990554"),
    ("6b9d62b1-1e61-4d84-92bd-4dc7c4c3a008", "fish-curry-rice", "Bengali fish curry and rice", "Rice dishes", 11.50, "Popular", "Home-style fish curry with potatoes, turmeric, and steamed rice.", 450, 28, "Fish", ["High protein"], "photo-1519708227418-c8fd9a32b7a2"),
]

INGREDIENTS = {
    "beef-tehari": [("Beef", 180, "g"), ("Basmati rice", 150, "g"), ("Yogurt", 30, "g"), ("Tehari spice", 8, "g")],
    "chicken-biryani": [("Chicken", 180, "g"), ("Basmati rice", 160, "g"), ("Yogurt", 35, "g"), ("Biryani spice", 8, "g")],
    "spinach-paneer-bowl": [("Spinach", 120, "g"), ("Paneer", 100, "g"), ("Rice", 140, "g"), ("Cumin", 2, "g")],
    "masoor-dal-rice": [("Red lentils", 100, "g"), ("Rice", 150, "g"), ("Tomato", 60, "g"), ("Garlic", 5, "g")],
    "chicken-khichuri": [("Chicken", 130, "g"), ("Rice", 100, "g"), ("Red lentils", 60, "g"), ("Mixed vegetables", 80, "g")],
    "vegetable-pulao": [("Basmati rice", 160, "g"), ("Carrot", 50, "g"), ("Green peas", 40, "g"), ("Fresh herbs", 5, "g")],
    "chickpea-curry": [("Chickpeas", 150, "g"), ("Rice", 140, "g"), ("Tomato", 70, "g"), ("Ginger", 5, "g")],
    "fish-curry-rice": [("White fish", 180, "g"), ("Rice", 150, "g"), ("Potato", 60, "g"), ("Turmeric", 2, "g")],
}


def upgrade() -> None:
    connection = op.get_bind()
    insert_meal = sa.text("""
        INSERT INTO meals (id, slug, title, chef, price, rating, image_url, tag, description,
          calories, protein, allergens, category, dietary, availability, nearby, visibility)
        VALUES (:id, :slug, :title, 'Community Home Kitchen', :price, 4.8,
          :image_url, :tag, :description, :calories, :protein, :allergens,
          :category, :dietary, 'Available now', true, 'published')
        ON CONFLICT (slug) DO NOTHING
    """)
    insert_ingredient = sa.text("""
        INSERT INTO meal_ingredients (meal_id, sort_order, name, quantity, unit)
        SELECT id, :sort_order, :name, :quantity, :unit FROM meals WHERE slug = :slug
        ON CONFLICT (meal_id, sort_order) DO NOTHING
    """)
    for meal in MEALS:
        (meal_id, slug, title, category, price, tag, description, calories, protein,
         allergens, dietary, image_key) = meal
        connection.execute(insert_meal, {
            "id": meal_id, "slug": slug, "title": title, "category": category,
            "price": price, "image_url": f"https://images.unsplash.com/{image_key}?auto=format&fit=crop&w=1000&q=85",
            "tag": tag, "description": description, "calories": calories,
            "protein": protein, "allergens": allergens, "dietary": dietary,
        })
        for order, (name, quantity, unit) in enumerate(INGREDIENTS[slug]):
            connection.execute(insert_ingredient, {"slug": slug, "sort_order": order, "name": name, "quantity": quantity, "unit": unit})


def downgrade() -> None:
    connection = op.get_bind()
    ids = [UUID(meal[0]) for meal in MEALS]
    statement = sa.text("DELETE FROM meals WHERE id = ANY(:ids)").bindparams(
        sa.bindparam("ids", type_=postgresql.ARRAY(postgresql.UUID(as_uuid=True)))
    )
    connection.execute(statement, {"ids": ids})

