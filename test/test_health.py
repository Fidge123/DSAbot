import asyncio
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from unittest import IsolatedAsyncioTestCase
from unittest.mock import patch

from bot import bot, health


class TestHealth(IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.file = Path(directory.name) / "healthy"
        patcher = patch.object(health, "HEALTH_FILE", self.file)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.addCleanup(health.set_connected, False)

    def test_unhealthy_without_connection(self):
        self.assertFalse(health.is_healthy())

    def test_connect_and_disconnect(self):
        health.set_connected(True)
        self.assertTrue(health.is_healthy())
        health.set_connected(False)
        self.assertFalse(health.is_healthy())
        self.assertFalse(self.file.exists())

    def test_stale_file_is_unhealthy(self):
        health.set_connected(True)
        stale = time.time() - health.MAX_AGE - 1
        os.utime(self.file, (stale, stale))
        self.assertFalse(health.is_healthy())

    async def test_heartbeat_refreshes_only_while_connected(self):
        with patch.object(health, "INTERVAL", 0.01):
            health.set_connected(True)
            os.utime(self.file, (0, 0))
            health.start_heartbeat()
            first = health._heartbeat
            health.start_heartbeat()
            self.assertIs(health._heartbeat, first)
            await asyncio.sleep(0.05)
            self.assertTrue(health.is_healthy())

            health.set_connected(False)
            await asyncio.sleep(0.05)
            self.assertFalse(self.file.exists())
            first.cancel()

    async def test_bot_events(self):
        with patch.object(health, "start_heartbeat"):
            await bot.on_ready()
        self.assertTrue(health.is_healthy())
        await bot.on_disconnect()
        self.assertFalse(health.is_healthy())
        await bot.on_resumed()
        self.assertTrue(health.is_healthy())

    def test_command_exit_code(self):
        env = {**os.environ, "HEALTH_FILE": str(self.file)}
        command = [sys.executable, "-m", "bot.health"]
        self.assertEqual(subprocess.run(command, check=False, env=env).returncode, 1)
        self.file.touch()
        self.assertEqual(subprocess.run(command, check=False, env=env).returncode, 0)
