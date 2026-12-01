"""Initialize inventory counts for the pre-existing published grocery catalog."""
from alembic import op
import sqlalchemy as sa

revision = "0005_backfill_catalog_stock"
down_revision = "0004_order_item_created_at"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(sa.text("""
        UPDATE grocery_products
        SET inventory_quantity = CASE stock_status
            WHEN 'Only 3 left' THEN 3
            WHEN 'Only 4 left' THEN 4
            WHEN 'Only 5 left' THEN 5
            WHEN 'Only 6 left' THEN 6
            WHEN 'In stock' THEN 20
            ELSE 0
        END
        WHERE visibility = 'published'
          AND app_supplier_user_id IS NULL
          AND inventory_quantity = 0
    """))


def downgrade() -> None:
    raise RuntimeError("Inventory backfill cannot be reversed safely after stock may have changed")
