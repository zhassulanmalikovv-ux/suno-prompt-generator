import unittest
from unittest.mock import patch
from types import SimpleNamespace

import httpx
import app


class ProviderTests(unittest.TestCase):
    def setUp(self):
        state = SimpleNamespace(session_state={}, secrets={
            "GEMINI_API_KEY": "g", "GROQ_API_KEY": "q", "OPENROUTER_API_KEY": "r"})
        fake = patch.object(app, "st", state)
        self.ui = fake.start()
        self.addCleanup(fake.stop)

    def request(self):
        return app.complete(app.configured_providers(), messages=[], temperature=.7,
                            max_completion_tokens=100, response_format=app.RESPONSE_FORMAT)

    @patch("app.httpx.post")
    def test_auto_fallback(self, post):
        del self.ui.secrets["GROQ_API_KEY"]
        post.side_effect = [httpx.Response(429), httpx.Response(200, json={
            "choices": [{"finish_reason": "stop", "message": {"content": "{}"}}]})]
        self.assertEqual(self.request(), "{}")
        self.assertEqual(self.ui.session_state["last_ai"], "OpenRouter")
        self.assertEqual([c.kwargs["headers"]["Authorization"] for c in post.call_args_list],
                         ["Bearer g", "Bearer r"])
        self.assertEqual(post.call_args.kwargs["json"]["model"], "openrouter/free")

    @patch("app.httpx.post")
    def test_manual_does_not_forward(self, post):
        self.ui.session_state["ai_provider"] = "Gemini"
        post.return_value = httpx.Response(429, text="private response")
        with self.assertRaisesRegex(ValueError, "^Gemini HTTP 429$"):
            self.request()
        post.assert_called_once()

    def test_session_limit(self):
        for _ in range(5):
            app.reserve_request()
        with self.assertRaises(ValueError):
            app.reserve_request()

    @patch("app.httpx.post")
    def test_invalid_json_uses_next_provider(self, post):
        from unittest.mock import Mock
        import json
        self.ui.empty = Mock()
        del self.ui.secrets["GROQ_API_KEY"]
        good = {"style_prompt": "Dombra", "structure_lyrics": "[Verse]\\nSong"}
        post.side_effect = [httpx.Response(200, json={
            "choices": [{"finish_reason": "stop", "message": {"content": value}}]})
            for value in ("bad", json.dumps(good))]
        result = app.generate_prompt(app.configured_providers(), "Song", "Jazz", "Soft", "Tenor", False)
        self.assertEqual(result["style_prompt"], "Dombra")
        self.assertEqual(self.ui.session_state["last_ai"], "OpenRouter")
        self.assertEqual(post.call_count, 2)
