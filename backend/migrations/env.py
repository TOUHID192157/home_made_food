from alembic import context
from sqlalchemy import engine_from_config, pool

from src.core.config import settings
from src.db.base import Base
from src.db import models  # noqa: F401

config = context.config
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    context.configure(url=settings.database_url, target_metadata=target_metadata, literal_binds=True, dialect_opts={"paramstyle": "named"}, compare_type=True, include_name=lambda name, type_, parent_names: name in {"app_users", "refresh_tokens", "auth_login_attempts"} if type_ == "table" else True)
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    if not settings.database_url:
        raise RuntimeError("Set DATABASE_URL before running Alembic")
    section = config.get_section(config.config_ini_section) or {}
    section["sqlalchemy.url"] = settings.database_url
    connectable = engine_from_config(section, prefix="sqlalchemy.", poolclass=pool.NullPool, pool_pre_ping=True)
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata, compare_type=True, include_name=lambda name, type_, parent_names: name in {"app_users", "refresh_tokens", "auth_login_attempts"} if type_ == "table" else True)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
