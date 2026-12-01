from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, JSON, Numeric, String, Text, func, text
from sqlalchemy.dialects.postgresql import ARRAY, UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.db.base import Base


class User(Base):
    __tablename__ = "app_users"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(24), default="customer")
    status: Mapped[str] = mapped_column(String(24), default="active")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    refresh_tokens: Mapped[list["RefreshToken"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("app_users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    family_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    family_expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    persistent: Mapped[bool] = mapped_column(Boolean, default=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    user: Mapped[User] = relationship(back_populates="refresh_tokens")


class LoginAttempt(Base):
    __tablename__ = "auth_login_attempts"

    client_digest: Mapped[str] = mapped_column(String(64), primary_key=True)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    window_started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class Meal(Base):
    __tablename__ = "meals"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True)
    slug: Mapped[str] = mapped_column(String)
    title: Mapped[str] = mapped_column(String)
    chef: Mapped[str] = mapped_column(String)
    price: Mapped[float] = mapped_column(Numeric(12, 2))
    rating: Mapped[float] = mapped_column(Numeric(3, 2))
    image_url: Mapped[str] = mapped_column(String)
    tag: Mapped[str] = mapped_column(String)
    description: Mapped[str] = mapped_column(Text)
    calories: Mapped[int] = mapped_column(Integer)
    protein: Mapped[int] = mapped_column(Integer)
    allergens: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String)
    dietary: Mapped[list[str]] = mapped_column(ARRAY(String))
    availability: Mapped[str] = mapped_column(String)
    nearby: Mapped[bool] = mapped_column(Boolean)
    visibility: Mapped[str] = mapped_column(String, default="published")
    app_chef_id: Mapped[UUID | None] = mapped_column(ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True, index=True)
    serves: Mapped[int] = mapped_column(Integer, default=1)
    preparation_minutes: Mapped[int] = mapped_column(Integer, default=30)
    carbohydrates: Mapped[float | None] = mapped_column(Numeric(8, 2), nullable=True)
    fat: Mapped[float | None] = mapped_column(Numeric(8, 2), nullable=True)
    fiber: Mapped[float | None] = mapped_column(Numeric(8, 2), nullable=True)
    sugar: Mapped[float | None] = mapped_column(Numeric(8, 2), nullable=True)
    sodium_mg: Mapped[float | None] = mapped_column(Numeric(10, 2), nullable=True)
    photo_urls: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    spice_customizable: Mapped[bool] = mapped_column(Boolean, default=False)
    oil_customizable: Mapped[bool] = mapped_column(Boolean, default=False)
    daily_capacity: Mapped[int] = mapped_column(Integer, default=0)
    ingredients: Mapped[list["MealIngredient"]] = relationship(order_by="MealIngredient.sort_order")


class MealIngredient(Base):
    __tablename__ = "meal_ingredients"

    meal_id: Mapped[UUID] = mapped_column(ForeignKey("meals.id", ondelete="CASCADE"), primary_key=True)
    sort_order: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String)
    quantity: Mapped[float] = mapped_column(Numeric(12, 3))
    unit: Mapped[str] = mapped_column(String)


class GroceryProduct(Base):
    __tablename__ = "grocery_products"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True)
    slug: Mapped[str] = mapped_column(String)
    name: Mapped[str] = mapped_column(String)
    unit: Mapped[str] = mapped_column(String)
    price: Mapped[float] = mapped_column(Numeric(12, 2))
    stock_status: Mapped[str] = mapped_column(String)
    category: Mapped[str] = mapped_column(String)
    image_url: Mapped[str] = mapped_column(String)
    supplier: Mapped[str] = mapped_column(String)
    nutrition_note: Mapped[str] = mapped_column(Text)
    visibility: Mapped[str] = mapped_column(String, default="published")
    inventory_quantity: Mapped[int] = mapped_column(Integer, default=0)
    low_stock_threshold: Mapped[int] = mapped_column(Integer, default=5)
    app_supplier_user_id: Mapped[UUID | None] = mapped_column(ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True, index=True)


class AppGroceryListItem(Base):
    __tablename__ = "app_grocery_list_items"
    __table_args__ = (Index("uq_app_grocery_list_owner_name_unit", "user_id", text("lower(name)"), "unit", unique=True),)

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("app_users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(160))
    quantity: Mapped[float] = mapped_column(Numeric(12, 3))
    unit: Mapped[str] = mapped_column(String(48))
    checked: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class AppCartItem(Base):
    __tablename__ = "app_cart_items"
    __table_args__ = (
        Index("uq_app_cart_meal", "user_id", "meal_id", unique=True, postgresql_where=text("meal_id IS NOT NULL")),
        Index("uq_app_cart_grocery", "user_id", "grocery_product_id", unique=True, postgresql_where=text("grocery_product_id IS NOT NULL")),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("app_users.id", ondelete="CASCADE"), index=True)
    item_type: Mapped[str] = mapped_column(String(16))
    meal_id: Mapped[UUID | None] = mapped_column(ForeignKey("meals.id", ondelete="RESTRICT"), nullable=True)
    grocery_product_id: Mapped[UUID | None] = mapped_column(ForeignKey("grocery_products.id", ondelete="RESTRICT"), nullable=True)
    quantity: Mapped[int] = mapped_column(Integer)
    customization: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    meal: Mapped["Meal | None"] = relationship(foreign_keys=[meal_id])
    product: Mapped[GroceryProduct | None] = relationship(foreign_keys=[grocery_product_id])


class AppCustomerProfile(Base):
    __tablename__ = "app_customer_profiles"

    user_id: Mapped[UUID] = mapped_column(ForeignKey("app_users.id", ondelete="CASCADE"), primary_key=True)
    phone: Mapped[str] = mapped_column(String(40), default="")
    address: Mapped[str] = mapped_column(Text, default="")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class AppDietPreferences(Base):
    __tablename__ = "app_diet_preferences"

    user_id: Mapped[UUID] = mapped_column(ForeignKey("app_users.id", ondelete="CASCADE"), primary_key=True)
    preference: Mapped[str] = mapped_column(String(80), default="Balanced")
    allergies: Mapped[str] = mapped_column(Text, default="")
    excluded_ingredients: Mapped[str] = mapped_column(Text, default="")
    budget: Mapped[float] = mapped_column(Numeric(12, 2), default=0)
    servings: Mapped[int] = mapped_column(Integer, default=1)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class AppFavorite(Base):
    __tablename__ = "app_favorites"

    user_id: Mapped[UUID] = mapped_column(ForeignKey("app_users.id", ondelete="CASCADE"), primary_key=True)
    meal_id: Mapped[UUID] = mapped_column(ForeignKey("meals.id", ondelete="CASCADE"), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AppSubscription(Base):
    __tablename__ = "app_subscriptions"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("app_users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(120))
    days: Mapped[str] = mapped_column(String(120))
    status: Mapped[str] = mapped_column(String(16), default="active")
    price: Mapped[float] = mapped_column(Numeric(12, 2))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AppOrder(Base):
    __tablename__ = "app_orders"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    order_number: Mapped[str] = mapped_column(String(32), unique=True)
    customer_id: Mapped[UUID] = mapped_column(ForeignKey("app_users.id", ondelete="RESTRICT"), index=True)
    status: Mapped[str] = mapped_column(String(32), default="placed", index=True)
    payment_method: Mapped[str] = mapped_column(String(32))
    payment_status: Mapped[str] = mapped_column(String(24), default="simulated")
    address_snapshot: Mapped[dict] = mapped_column(JSON)
    subtotal: Mapped[float] = mapped_column(Numeric(12, 2))
    delivery_fee: Mapped[float] = mapped_column(Numeric(12, 2))
    service_fee: Mapped[float] = mapped_column(Numeric(12, 2))
    discount: Mapped[float] = mapped_column(Numeric(12, 2), default=0)
    total: Mapped[float] = mapped_column(Numeric(12, 2))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    items: Mapped[list["AppOrderItem"]] = relationship(cascade="all, delete-orphan", order_by="AppOrderItem.created_at")
    participants: Mapped[list["AppOrderParticipant"]] = relationship(cascade="all, delete-orphan")


class AppOrderItem(Base):
    __tablename__ = "app_order_items"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    order_id: Mapped[UUID] = mapped_column(ForeignKey("app_orders.id", ondelete="CASCADE"), index=True)
    item_type: Mapped[str] = mapped_column(String(16))
    meal_id: Mapped[UUID | None] = mapped_column(ForeignKey("meals.id", ondelete="SET NULL"), nullable=True, index=True)
    grocery_product_id: Mapped[UUID | None] = mapped_column(ForeignKey("grocery_products.id", ondelete="SET NULL"), nullable=True, index=True)
    name_snapshot: Mapped[str] = mapped_column(String(200))
    quantity: Mapped[int] = mapped_column(Integer)
    unit_price: Mapped[float] = mapped_column(Numeric(12, 2))
    line_total: Mapped[float] = mapped_column(Numeric(12, 2))
    customization: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    meal: Mapped[Meal | None] = relationship(foreign_keys=[meal_id])


class AppOrderParticipant(Base):
    __tablename__ = "app_order_participants"

    order_id: Mapped[UUID] = mapped_column(ForeignKey("app_orders.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("app_users.id", ondelete="CASCADE"), primary_key=True, index=True)
    role: Mapped[str] = mapped_column(String(16), primary_key=True)
