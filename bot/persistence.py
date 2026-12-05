import os
from datetime import UTC, datetime

from pony import orm

db = orm.Database()

if os.getenv("DATABASE_URL"):
    db.bind(provider="postgres", dsn=os.getenv("DATABASE_URL"))
else:
    db.bind(provider="sqlite", filename="persistence.db", create_db=True)


def utcnow() -> datetime:
    """Current time in UTC as a naive datetime, the format of all timestamps stored in the database."""
    return datetime.now(UTC).replace(tzinfo=None)


def on_ready():
    db.generate_mapping(create_tables=True)
    # orm.set_sql_debug(True)
