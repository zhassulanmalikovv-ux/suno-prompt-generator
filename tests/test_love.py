import json
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
from streamlit.testing.v1 import AppTest
from love_story import timeline, validate_song, revise

SONG = dict(titles=list("ABCDE"), style_prompt="Piano duet", vocal="Duet",
            structure_lyrics="[Verse 1 - Male]\nHello\n[Chorus]\nLove\n\n[Verse 2 - Female]\nWorld",
            shots=["City"]*7)


def response(content):
    return httpx.Response(200, json={"choices":[{"finish_reason":"stop",
        "message":{"content":json.dumps(content)}}]})


class LoveTests(unittest.TestCase):
    def test_music_directory(self):
        from music_links import choices
        rows=choices()
        self.assertEqual(len(rows),len(set(x["url"] for x in rows)))
        self.assertTrue(all(x["url"].startswith("https://") for x in rows))
        a=self.studio()
        a.radio(key="navigation_page").set_value("platforms").run()
        self.assertFalse(a.exception)
        self.assertIn("Boomy", next(m.value for m in a.markdown if m.value.startswith('<div class="music-grid"')))
        a.checkbox(key="music_renew").check().run()
        self.assertNotIn("Boomy", next(m.value for m in a.markdown if m.value.startswith('<div class="music-grid"')))
        self.assertIn("Suno", next(m.value for m in a.markdown if m.value.startswith('<div class="music-grid"')))

    def test_lengths(self):
        for duration in (30, 60, 90, 120, 180, 240, 300):
            plan = timeline(duration)
            self.assertEqual(plan[0][1], 0)
            self.assertEqual(plan[-1][2], duration)
            self.assertTrue(all(a[2] == b[1] for a,b in zip(plan,plan[1:])))
            self.assertTrue(all(b > a for _,a,b in plan))

    def test_validation(self):
        validate_song(json.dumps(SONG),7)
        for key, val in (("titles",["No"]),("shots",[]),("structure_lyrics","No tags"),("style_prompt"," "*910)):
            with self.assertRaises(ValueError):
                validate_song(json.dumps({**SONG,key:val}),7)
        self.assertEqual(revise(SONG["structure_lyrics"], "Hi"), SONG["structure_lyrics"].replace("Love","Hi"))

    def studio(self):
        app = AppTest.from_file(str(Path(__file__).resolve().parents[1]/"app.py"),default_timeout=35).run()
        app.secrets["GEMINI_API_KEY"]="mock"
        app.radio(key="navigation_page").set_value("love").run()
        self.assertFalse(app.exception)
        return app

    @patch("httpx.post")
    def test_song(self, post):
        a=self.studio()
        a.button(key="_love_generate").click().run()
        post.assert_not_called()
        a.radio(key="love_mode").set_value("pro").run()
        a.checkbox(key="love_names").check().run()
        a.text_input(key="love_his").set_value("Omitted").run()
        a.checkbox(key="love_names").uncheck().run()
        a.text_area(key="love_story").set_value("A garden at night").run()
        post.return_value=response(SONG)
        a.button(key="_love_generate").click().run()
        self.assertFalse(a.exception)
        self.assertNotIn("Omitted", str(post.call_args))
        self.assertIn("Piano", a.session_state["item_love"]["style"])
        self.assertIn("3:00", a.session_state["item_love"]["extra"])
        a.radio(key="navigation_page").set_value("studio").run()
        self.assertFalse(a.exception)

    @patch("httpx.post")
    def test_interview(self, post):
        a=self.studio()
        a.radio(key="love_mode").set_value("interview").run()
        a.text_area(key="love_answer_0").set_value("spring").run()
        post.return_value=response({"question":"Rain?"})
        a.button(key="_love_next").click().run()
        self.assertFalse(a.exception)
        self.assertEqual(a.text_area(key="love_answer_1").label,"Rain?")
        a.text_area(key="love_answer_1").set_value("yes").run()
        post.return_value=response(SONG)
        a.button(key="_love_generate").click().run()
        self.assertFalse(a.exception)
        self.assertIn("spring",str(post.call_args))
        self.assertIn("yes",str(post.call_args))
        a.button(key="_love_reset").click().run()
        self.assertEqual(a.session_state["love_turns"],[])
