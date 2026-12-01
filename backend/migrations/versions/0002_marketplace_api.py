"""Add custom-JWT-owned marketplace data without touching legacy rows.

Revision ID: 0002_marketplace_api
Revises: 0001_custom_auth
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0002_marketplace_api"
down_revision = "0001_custom_auth"
branch_labels = None
depends_on = None

uuid_type = postgresql.UUID(as_uuid=True)


def upgrade() -> None:
    op.add_column("meals", sa.Column("app_chef_id", uuid_type, sa.ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True))
    op.create_index("ix_meals_app_chef_id", "meals", ["app_chef_id"])
    op.add_column("grocery_products", sa.Column("app_supplier_user_id", uuid_type, sa.ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True))
    op.create_index("ix_grocery_products_app_supplier_user_id", "grocery_products", ["app_supplier_user_id"])

    op.create_table(
        "app_grocery_list_items",
        sa.Column("id", uuid_type, primary_key=True),
        sa.Column("user_id", uuid_type, sa.ForeignKey("app_users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("quantity", sa.Numeric(12, 3), nullable=False),
        sa.Column("unit", sa.String(48), nullable=False),
        sa.Column("checked", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("quantity > 0", name="ck_app_grocery_list_quantity_positive"),
    )
    op.create_index("ix_app_grocery_list_items_user_id", "app_grocery_list_items", ["user_id"])
    op.create_index(
        "uq_app_grocery_list_owner_name_unit",
        "app_grocery_list_items",
        ["user_id", sa.text("lower(name)"), "unit"],
        unique=True,
    )

    op.create_table(
        "app_cart_items",
        sa.Column("id", uuid_type, primary_key=True),
        sa.Column("user_id", uuid_type, sa.ForeignKey("app_users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("item_type", sa.String(16), nullable=False),
        sa.Column("meal_id", uuid_type, sa.ForeignKey("meals.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("grocery_product_id", uuid_type, sa.ForeignKey("grocery_products.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("customization", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("quantity > 0", name="ck_app_cart_items_quantity_positive"),
        sa.CheckConstraint("(item_type = 'meal' and meal_id is not null and grocery_product_id is null) or (item_type = 'grocery' and grocery_product_id is not null and meal_id is null)", name="ck_app_cart_items_kind_target"),
    )
    op.create_index("ix_app_cart_items_user_id", "app_cart_items", ["user_id"])
    op.create_index("uq_app_cart_meal", "app_cart_items", ["user_id", "meal_id"], unique=True, postgresql_where=sa.text("meal_id is not null"))
    op.create_index("uq_app_cart_grocery", "app_cart_items", ["user_id", "grocery_product_id"], unique=True, postgresql_where=sa.text("grocery_product_id is not null"))

    op.create_table(
        "app_customer_profiles",
        sa.Column("user_id", uuid_type, sa.ForeignKey("app_users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("phone", sa.String(40), nullable=False, server_default=""),
        sa.Column("address", sa.Text(), nullable=False, server_default=""),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_table(
        "app_diet_preferences",
        sa.Column("user_id", uuid_type, sa.ForeignKey("app_users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("preference", sa.String(80), nullable=False, server_default="Balanced"),
        sa.Column("allergies", sa.Text(), nullable=False, server_default=""),
        sa.Column("excluded_ingredients", sa.Text(), nullable=False, server_default=""),
        sa.Column("budget", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("servings", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("budget >= 0", name="ck_app_diet_preferences_budget_nonnegative"),
        sa.CheckConstraint("servings > 0", name="ck_app_diet_preferences_servings_positive"),
    )
    op.create_table(
        "app_favorites",
        sa.Column("user_id", uuid_type, sa.ForeignKey("app_users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("meal_id", uuid_type, sa.ForeignKey("meals.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_table(
        "app_subscriptions",
        sa.Column("id", uuid_type, primary_key=True),
        sa.Column("user_id", uuid_type, sa.ForeignKey("app_users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(120), nullable=False),
        sa.Column("days", sa.String(120), nullable=False),
        sa.Column("status", sa.String(16), nullable=False, server_default="active"),
        sa.Column("price", sa.Numeric(12, 2), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("status in ('active', 'paused', 'cancelled')", name="ck_app_subscriptions_status"),
        sa.CheckConstraint("price >= 0", name="ck_app_subscriptions_price_nonnegative"),
    )
    op.create_index("ix_app_subscriptions_user_id", "app_subscriptions", ["user_id"])

    op.create_table(
        "app_orders",
        sa.Column("id", uuid_type, primary_key=True),
        sa.Column("order_number", sa.String(32), nullable=False, unique=True),
        sa.Column("customer_id", uuid_type, sa.ForeignKey("app_users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("status", sa.String(32), nullable=False, server_default="placed"),
        sa.Column("payment_method", sa.String(32), nullable=False),
        sa.Column("payment_status", sa.String(24), nullable=False, server_default="simulated"),
        sa.Column("address_snapshot", sa.JSON(), nullable=False),
        sa.Column("subtotal", sa.Numeric(12, 2), nullable=False),
        sa.Column("delivery_fee", sa.Numeric(12, 2), nullable=False),
        sa.Column("service_fee", sa.Numeric(12, 2), nullable=False),
        sa.Column("discount", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("total", sa.Numeric(12, 2), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("payment_method in ('demo_card', 'cash_on_delivery')", name="ck_app_orders_payment_method"),
        sa.CheckConstraint("subtotal >= 0 and delivery_fee >= 0 and service_fee >= 0 and discount >= 0 and total >= 0", name="ck_app_orders_amounts_nonnegative"),
    )
    op.create_index("ix_app_orders_customer_id", "app_orders", ["customer_id"])
    op.create_index("ix_app_orders_status", "app_orders", ["status"])
    op.create_table(
        "app_order_items",
        sa.Column("id", uuid_type, primary_key=True),
        sa.Column("order_id", uuid_type, sa.ForeignKey("app_orders.id", ondelete="CASCADE"), nullable=False),
        sa.Column("item_type", sa.String(16), nullable=False),
        sa.Column("meal_id", uuid_type, sa.ForeignKey("meals.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("grocery_product_id", uuid_type, sa.ForeignKey("grocery_products.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("name_snapshot", sa.String(200), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("unit_price", sa.Numeric(12, 2), nullable=False),
        sa.Column("line_total", sa.Numeric(12, 2), nullable=False),
        sa.Column("customization", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.CheckConstraint("quantity > 0", name="ck_app_order_items_quantity_positive"),
        sa.CheckConstraint("unit_price >= 0 and line_total >= 0", name="ck_app_order_items_amounts_nonnegative"),
        sa.CheckConstraint("(item_type = 'meal' and meal_id is not null and grocery_product_id is null) or (item_type = 'grocery' and grocery_product_id is not null and meal_id is null)", name="ck_app_order_items_kind_target"),
    )
    op.create_index("ix_app_order_items_order_id", "app_order_items", ["order_id"])
    op.create_index("ix_app_order_items_meal_id", "app_order_items", ["meal_id"])
    op.create_index("ix_app_order_items_grocery_product_id", "app_order_items", ["grocery_product_id"])
    op.create_table(
        "app_order_participants",
        sa.Column("order_id", uuid_type, sa.ForeignKey("app_orders.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("user_id", uuid_type, sa.ForeignKey("app_users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("role", sa.String(16), primary_key=True),
        sa.CheckConstraint("role in ('chef', 'supplier', 'delivery')", name="ck_app_order_participants_role"),
    )
    op.create_index("ix_app_order_participants_user_role", "app_order_participants", ["user_id", "role"])


def downgrade() -> None:
    raise RuntimeError("Marketplace rollback is disabled to protect live orders and user data")
