"""PostgreSQL updated_at triggers and Row-Level Security (RLS) hardening.

Revision ID: 0002_rls_triggers
Revises: f906c71f6fa1
Create Date: 2026-12-06 22:15:00
"""
from typing import Sequence, Union
from alembic import op

revision: str = "0002_rls_triggers"
down_revision: Union[str, None] = "f906c71f6fa1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_TABLES_WITH_TRIGGERS = [
    "users",
    "profiles",
    "organizations",
    "properties",
    "projects",
    "leads",
    "appointments",
]


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name != "postgresql":
        return

    op.execute(
        """
        CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $$
        BEGIN
          NEW.updated_at = NOW();
          RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        """
    )

    for tbl in _TABLES_WITH_TRIGGERS:
        op.execute(f"DROP TRIGGER IF EXISTS tr_{tbl}_updated_at ON {tbl};")
        op.execute(
            f"""
            CREATE TRIGGER tr_{tbl}_updated_at
              BEFORE UPDATE ON {tbl}
              FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
            """
        )

    # Enable Row-Level Security for PostgreSQL defense-in-depth
    for tbl in ["properties", "projects", "leads", "appointments", "favorites"]:
        op.execute(f"ALTER TABLE {tbl} ENABLE ROW LEVEL SECURITY;")

    op.execute(
        """
        DROP POLICY IF EXISTS "Public Read Published Properties" ON properties;
        CREATE POLICY "Public Read Published Properties"
          ON properties FOR SELECT
          USING (status = 'published' AND deleted_at IS NULL);
        """
    )
    op.execute(
        """
        DROP POLICY IF EXISTS "Public Read Published Projects" ON projects;
        CREATE POLICY "Public Read Published Projects"
          ON projects FOR SELECT
          USING (deleted_at IS NULL);
        """
    )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name != "postgresql":
        return

    for tbl in ["properties", "projects", "leads", "appointments", "favorites"]:
        op.execute(f"ALTER TABLE {tbl} DISABLE ROW LEVEL SECURITY;")
    for tbl in _TABLES_WITH_TRIGGERS:
        op.execute(f"DROP TRIGGER IF EXISTS tr_{tbl}_updated_at ON {tbl};")
    op.execute("DROP FUNCTION IF EXISTS update_updated_at_column();")
