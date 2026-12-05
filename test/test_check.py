from unittest import TestCase
from unittest.mock import MagicMock, patch

from bot import check, note
from bot.checks import AttributeCheck, GenericCheck, SkillCheck
from test.mocks import MockAuthor, MockMessage


class TestCheck(TestCase):
    def test_parse(self):
        author = MockAuthor("TestUser")

        self.assertIsInstance(check.create_check(author, "13 14 15@2"), SkillCheck)
        self.assertIsInstance(check.create_check(author, "13"), AttributeCheck)
        self.assertIsInstance(check.create_check(author, "13 @2"), AttributeCheck)
        self.assertIsInstance(check.create_check(author, "13 14 -2"), GenericCheck)
        self.assertIsInstance(check.create_check(author, "13 14 @2"), GenericCheck)

    def checkPayload(self, response_object, expected):
        self.assertEqual(response_object.messages[0]["args"][0], "@TestUser" + expected)

    @patch("random.randint", new_callable=MagicMock())
    def test_fate(self, mock_randint: MagicMock):
        user = MockAuthor("TestUser")
        note_id = f"schips_{user!s}"
        note.create_note(note_id, True, 3, user)

        mock_randint.return_value = 12
        first = check.create_response(MockMessage(user, "11,9,9@4"))
        self.checkPayload(
            first,
            " \n```py\nEEW:      11   9   9\nWürfel:   12  12  12\nFW 4      -1  -3  -3 = -3 FP\nNicht bestanden\n```",
        )
        other_message = MockMessage(MockAuthor("NotTestUser"), "14,14,10@6")
        check.create_response(other_message)
        self.assertNotEqual(user, other_message.author)

        mock_randint.return_value = 2
        second = check.create_response(MockMessage(user, "schips rrr"))
        self.checkPayload(
            second,
            " \n```py\nEEW:      11   9   9\nWürfel:    2   2   2\nFW 4                 = 4 FP\nBestanden mit QS 2\n```",
        )
        mock_randint.return_value = 10
        third = check.create_response(MockMessage(user, "schips rkk"))
        self.checkPayload(
            third,
            " \n```py\nEEW:      11   9   9\nWürfel:   10   2   2\nFW 4                 = 4 FP\nBestanden mit QS 2\n```",
        )
        mock_randint.return_value = 10
        fourth = check.create_response(MockMessage(user, "schips rkk"))
        self.checkPayload(
            fourth,
            " \n```py\nEEW:      11   9   9\nWürfel:   10   2   2\nFW 4                 = 4 FP\nBestanden mit QS 2\n```",
        )
        mock_randint.return_value = 10
        fifth = check.create_response(MockMessage(user, "schips rkk"))
        self.checkPayload(fifth, " Keine Schips übrig!")

        note.delete_note(user, note_id)

    @patch("random.randint", new_callable=MagicMock())
    def test_force(self, mock_randint: MagicMock):
        user = MockAuthor("TestUser")
        mock_randint.return_value = 12
        first = check.create_response(MockMessage(user, "14,14,14@12"))
        self.checkPayload(
            first,
            " \n```py\nRoutineprobe: 6 FP = QS 2\n```",
        )
        second = check.create_response(MockMessage(user, "force"))
        self.checkPayload(
            second,
            " \n```py\nEEW:      14  14  14\nWürfel:   12  12  12\nFW 12                = 12 FP\nBestanden mit QS 4\n```",
        )

    @patch("random.randint", new_callable=MagicMock())
    def test_retry_repeat(self, mock_randint: MagicMock):
        user = MockAuthor("TestUser")
        mock_randint.return_value = 12
        first = check.create_response(MockMessage(user, "11,9,9@4"))
        self.checkPayload(
            first,
            " \n```py\nEEW:      11   9   9\nWürfel:   12  12  12\nFW 4      -1  -3  -3 = -3 FP\nNicht bestanden\n```",
        )
        mock_randint.return_value = 10
        second = check.create_response(MockMessage(user, "repeat"))
        self.checkPayload(
            second,
            " \n```py\nEEW:      11   9   9\nWürfel:   10  10  10\nFW 4          -1  -1 = 2 FP\nBestanden mit QS 1\n```",
        )
        mock_randint.return_value = 9
        third = check.create_response(MockMessage(user, "retry"))
        self.checkPayload(
            third,
            " \n```py\nEEW:      10   8   8\nWürfel:    9   9   9\nFW 4          -1  -1 = 2 FP\nBestanden mit QS 1\n```",
        )

    def test_find_best(self):
        bad_roll = (0, (4, 12))
        good_roll = (1, (1, 12))
        self.assertEqual(check.find_best(bad_roll, good_roll), good_roll)

        bad_roll = (2, (14, 12))
        good_roll = (3, (13, 12))
        self.assertEqual(check.find_best(bad_roll, good_roll), good_roll)

        bad_roll = (0, (1, 12))
        good_roll = (1, (1, 3))
        self.assertEqual(check.find_best(bad_roll, good_roll), good_roll)

    @patch("random.randint", new_callable=MagicMock())
    def test_incompetence(self, mock_randint: MagicMock):
        user = MockAuthor("TestUser")

        mock_randint.return_value = 12
        skill_check = check.create_response(MockMessage(user, "11,10,9@4"))
        self.checkPayload(
            skill_check,
            " \n```py\nEEW:      11  10   9\nWürfel:   12  12  12\nFW 4      -1  -2  -3 = -2 FP\nNicht bestanden\n```",
        )

        mock_randint.return_value = 9
        aptitude = check.create_response(MockMessage(user, "unfähig"))
        self.checkPayload(
            aptitude,
            " \n```py\nEEW:      11  10   9\nWürfel:   12  12   9\nFW 4      -1  -2     = 1 FP\nBestanden mit QS 1\n```",
        )

        mock_randint.return_value = 13
        aptitude = check.create_response(MockMessage(user, "incompetent"))
        self.checkPayload(
            aptitude,
            " \n```py\nEEW:      11  10   9\nWürfel:   12  12  13\nFW 4      -1  -2  -4 = -3 FP\nNicht bestanden\n```",
        )

    @patch("random.randint", new_callable=MagicMock())
    def test_aptitude(self, mock_randint: MagicMock):
        user = MockAuthor("TestUser")

        mock_randint.return_value = 12
        skill_check = check.create_response(MockMessage(user, "11,9,9@4"))
        self.checkPayload(
            skill_check,
            " \n```py\nEEW:      11   9   9\nWürfel:   12  12  12\nFW 4      -1  -3  -3 = -3 FP\nNicht bestanden\n```",
        )

        mock_randint.return_value = 2
        aptitude = check.create_response(MockMessage(user, "begabung 2"))
        self.checkPayload(
            aptitude,
            " \n```py\nEEW:      11   9   9\nWürfel:   12   2  12\nFW 4      -1      -3 = 0 FP\nBestanden mit QS 1\n```",
        )

    def test_schip_split(self):
        self.assertEqual(check.schip_split("rkr"), [True, False, True])
        # case-insensitive, and every occurrence is replaced (not just the first two)
        self.assertEqual(check.schip_split("Reroll KEEP reroll reroll"), [True, False, True, True])
