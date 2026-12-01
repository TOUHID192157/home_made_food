"""Add the timestamp expected by the order-item model."""
from alembic import op
import sqlalchemy as sa

revision = "0004_order_item_created_at"
down_revision = "0003_expand_meal_catalog"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "app_order_items",
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_column("app_order_items", "created_at")
