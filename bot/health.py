"""Health state for Docker's health check: a file whose age shows when the bot was last connected to Discord.

`python -m bot.health` exits 0 if the bot is connected, 1 otherwise.
It does not import discord, so it starts fast.
"""

import asyncio
import os
import sys
import tempfile
import time
from pathlib import Path

HEALTH_FILE = Path(os.getenv("HEALTH_FILE", Path(tempfile.gettempdir()) / "dsabot-healthy"))
INTERVAL = 30
# A hung event loop stops refreshing the file, so it goes stale.
MAX_AGE = 3 * INTERVAL

_connected = False
_heartbeat: asyncio.Task | None = None


def set_connected(connected: bool) -> None:
    global _connected
    _connected = connected
    if connected:
        HEALTH_FILE.touch()
    else:
        HEALTH_FILE.unlink(missing_ok=True)


async def _refresh() -> None:
    while True:
        await asyncio.sleep(INTERVAL)
        if _connected:
            HEALTH_FILE.touch()


def start_heartbeat() -> None:
    """Refreshes the file while connected; safe to call on every `on_ready`."""
    global _heartbeat
    if _heartbeat is None or _heartbeat.done():
        _heartbeat = asyncio.create_task(_refresh())


def is_healthy() -> bool:
    try:
        age = time.time() - HEALTH_FILE.stat().st_mtime
    except FileNotFoundError:
        return False
    return age < MAX_AGE


if __name__ == "__main__":
    sys.exit(0 if is_healthy() else 1)
