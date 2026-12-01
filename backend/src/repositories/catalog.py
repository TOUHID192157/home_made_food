from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from src.db.models import GroceryProduct, Meal


def published_meals(db: Session) -> list[Meal]:
    return list(db.scalars(select(Meal).where(Meal.visibility == "published").options(selectinload(Meal.ingredients)).order_by(Meal.slug)).all())


def published_groceries(db: Session) -> list[GroceryProduct]:
    return list(db.scalars(select(GroceryProduct).where(GroceryProduct.visibility == "published").order_by(GroceryProduct.slug)).all())
