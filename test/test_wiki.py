from unittest import IsolatedAsyncioTestCase
from unittest.mock import patch

from bot import wiki as wiki_module
from test.mocks import MockAuthor, MockMessage

# from unittest import TestCase

# from bot import wiki
# from test.mocks import MockAuthor, MockMessage


# class TestWiki(TestCase):
#     def test_find(self):
#         results = wiki.find("igni")

#         self.assertEqual(results[0]["title"], "Ignifaxius")
#         self.assertEqual(
#             results[0]["url"],
#             "http://ulisses-regelwiki.de/index.php/ZS_Ignifaxius.html",
#         )
#         self.assertEqual(results[1]["title"], "Ignisphaero")
#         self.assertEqual(
#             results[1]["url"],
#             "http://ulisses-regelwiki.de/index.php/ZS_Ignisphaero.html",
#         )

#         results = wiki.find("ignifaxius")

#         self.assertEqual(results[0]["title"], "Ignifaxius")
#         self.assertEqual(results[0]["score"], 100)

#         results = wiki.find("Wuchtschlag")

#         self.assertEqual(results[0]["title"], "Wuchtschlag I-III")
#         self.assertEqual(results[0]["score"], 100)

#         results = wiki.find("Passierschlag", True)

#         self.assertEqual(
#             results[0]["title"], "Kritische Erfolge bei Verteidigung im Nahkampf"
#         )
#         self.assertEqual(results[0]["score"], 46)

#     def test_res(self):
#         result = wiki.create_response(
#             MockMessage(MockAuthor("TestUser"), "wiki Passierschlag")
#         )
#         expected = "@TestUser\nKritische Erfolge bei Verteidigung im Nahkampf (46%)"
#         self.assertEqual(result.messages[0]["args"][0][: len(expected)], expected)


class TestWikiWithoutDatabase(IsolatedAsyncioTestCase):
    @patch("bot.wiki.DB_URL", None)
    async def test_not_configured(self):
        message = MockMessage(MockAuthor("TestUser"), "wiki Ignifaxius")
        response = wiki_module.create_response(message)
        self.assertIsNotNone(response)
        await response.send()
        message.channel.send.assert_called_with("@TestUser Die Wiki-Suche ist nicht eingerichtet.")
