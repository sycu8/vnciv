"""Keep the project, lockfile and both public API descriptors on one version."""

import json
import tomllib
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class ReleaseVersion(unittest.TestCase):
    def test_public_versions_match_project(self):
        project = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))["project"]
        lock = tomllib.loads((ROOT / "uv.lock").read_text(encoding="utf-8"))
        packages = [p["version"] for p in lock["package"] if p["name"] == project["name"]]
        self.assertEqual(packages, [project["version"]])
        api = json.loads((ROOT / "web/docs/openapi.json").read_text(encoding="utf-8"))
        card = json.loads((ROOT / "web/mcp/server-card.json").read_text(encoding="utf-8"))
        self.assertEqual(api["info"]["version"], project["version"])
        self.assertEqual(card["version"], project["version"])
