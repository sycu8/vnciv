"""VNciv Data Platform client for Python 3. Uses only the standard library."""

import json
import re
from urllib.parse import urlencode
from urllib.request import Request, urlopen


def _province_path(code):
    if not isinstance(code, str) or not re.fullmatch(r"[0-9]{2}", code):
        raise ValueError('Use a two-digit code such as "01".')
    return "/provinces/" + code


class VNciv:
    def __init__(self, base="https://vnciv.orangecloud.vn/api/v1", timeout=20):
        self.base = base.rstrip("/")
        self.timeout = timeout

    def _get(self, path):
        request = Request(self.base + path, headers={"User-Agent": "VNciv-Python/1.2", "Accept": "application/json"})
        with urlopen(request, timeout=self.timeout) as response:
            return json.load(response)

    def find_provinces(self, query=""):
        return self._get("/provinces?" + urlencode({"q": query}))

    def province(self, code):
        return self._get(_province_path(code))

    def snapshot(self):
        return self._get("/provinces/snapshot")

    def landmarks(self, code):
        return self._get(_province_path(code) + "/landmarks")

    def national(self):
        return self._get("/national")

    def game_map(self):
        return self._get("/game-map")

    def province_game(self, code):
        return self._get(_province_path(code) + "/game")
