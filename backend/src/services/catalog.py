from sqlalchemy.orm import Session

from src.repositories.catalog import published_groceries, published_meals


def get_meals(db: Session) -> list[dict]:
    return [
        {"id": row.slug, "title": row.title, "chef": row.chef, "price": float(row.price), "rating": float(row.rating),
         "image": row.image_url, "tag": row.tag, "description": row.description,
         "ingredients": [{"name": item.name, "quantity": float(item.quantity), "unit": item.unit} for item in row.ingredients],
         "calories": row.calories, "protein": row.protein, "allergens": row.allergens, "category": row.category,
         "dietary": row.dietary, "availability": row.availability, "nearby": row.nearby}
        for row in published_meals(db)
    ]


def get_groceries(db: Session) -> list[dict]:
    return [
        {"id": row.slug, "name": row.name, "unit": row.unit, "price": float(row.price), "stock": row.stock_status,
         "category": row.category, "image": row.image_url, "supplier": row.supplier, "nutritionNote": row.nutrition_note}
        for row in published_groceries(db)
    ]
