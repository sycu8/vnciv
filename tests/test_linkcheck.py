import unittest
from unittest.mock import patch

from scripts import linkcheck


class TestPinnedGithubLinks(unittest.TestCase):
    revision = "a" * 40
    url = f"https://github.com/owner/repo/blob/{revision}/data/records.json"
    raw = f"https://raw.githubusercontent.com/owner/repo/{revision}/data/records.json"

    def test_throttled_preview_checks_the_same_pinned_file(self):
        with patch.object(linkcheck, "_request", side_effect=[(503, ""), (503, ""), (429, ""), (206, "text/plain")]) as request:
            result = linkcheck.check(self.url, [])
        self.assertEqual(result["method"], "E_raw")
        self.assertEqual(request.call_args.args[0], self.raw)

    def test_a_missing_file_still_fails(self):
        with patch.object(linkcheck, "_request", side_effect=[(503, ""), (503, ""), (429, ""), (404, "")]):
            result = linkcheck.check(self.url, [])
        self.assertFalse(result["ok"])
