import os
from datetime import UTC, datetime

from pony import orm

db = orm.Database()

if os.getenv("DATABASE_URL"):
    db.bind(provider="postgres", dsn=os.getenv("DATABASE_URL"))
else:
    # SQLITE_PATH=":memory:" gives a throwaway database (used by the tests).
    db.bind(provider="sqlite", filename=os.getenv("SQLITE_PATH", "persistence.db"), create_db=True)


def utcnow() -> datetime:
    """Current time in UTC as a naive datetime, the format of all timestamps stored in the database."""
    return datetime.now(UTC).replace(tzinfo=None)


def on_ready():
    # Discord sends READY again after a new session, but the mapping can only be generated once.
    if db.schema is None:
        if db.provider_name == "postgres":
            # The wiki search ranks titles with word_similarity; pg_trgm is trusted, so the database's owner may create it.
            with orm.db_session:
                db.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
        db.generate_mapping(create_tables=True)
    # orm.set_sql_debug(True)
