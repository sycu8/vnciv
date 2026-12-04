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


class TestProjectOwnerLinks(unittest.TestCase):
    def test_automated_access_refusals_are_reported_separately(self):
        with patch.object(linkcheck, "_request", side_effect=[(999, ""), (999, ""), (429, "")]):
            result = linkcheck.check("https://www.linkedin.com/in/sycule", [])
        self.assertFalse(result["ok"])
        self.assertTrue(result["restricted"])

    def test_missing_owner_page_and_restricted_source_still_fail(self):
        cases = [
            ("https://buymeacoffee.com/sycule", [(403, ""), (403, ""), (404, "")]),
            ("https://www.openstreetmap.org/copyright", [(403, "")] * 3),
        ]
        for url, attempts in cases:
            with self.subTest(url=url), patch.object(linkcheck, "_request", side_effect=attempts):
                result = linkcheck.check(url, [])
                self.assertFalse(result["ok"])
                self.assertNotIn("restricted", result)
