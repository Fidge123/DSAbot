"""Test setup. Runs before any test module imports the bot (tests are imported as `test.*`)."""

import os

# Never touch a configured (possibly production) database; use a throwaway in-memory SQLite instead.
os.environ.pop("DATABASE_URL", None)
os.environ["SQLITE_PATH"] = ":memory:"

# These imports must come after the environment is set.
import bot.bot  # noqa: F401  (registers all database entities)
from bot import persistence

persistence.on_ready()
