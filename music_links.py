"""Public destinations only. No prompt, user identifier or credential is included in URLs."""
from html import escape

import streamlit as st

from ui_i18n import locale

# Name, homepage, official allowance source, category, renewal, quantity, unit.
CATALOG = [
    ("Suno", "suno.com/create", "help.suno.com/en/articles/9601601", "song", "day", 50, "credits"),
    ("Udio", "www.udio.com/", "help.udio.com/en/articles/10739134-credits-and-credit-limits", "song", "day", 10, "udio"),
    ("Google Flow Music", "www.flowmusic.app/", "www.flowmusic.app/pricing", "song", "day", None, "credits"),
    ("Brev AI", "brev.ai/", "brev.ai/pricing", "song", "day", 25, "credits"),
    ("SongGenerator", "songgenerator.io/", "songgenerator.io/pricing", "song", "day", 25, "credits"),
    ("AIMusic", "aimusic.so/", "aimusic.so/pricing", "song", "day", 15, "credits"),
    ("MusicGPT", "musicgpt.com/", "musicgpt.com/pricing", "song", "month", 500, "credits"),
    ("Stable Audio", "stableaudio.com/", "stableaudio.com/", "track", "month", 50, "credits"),
    ("MusicCreator", "www.musiccreator.ai/", "www.musiccreator.ai/ai-music-generator-app", "song", "year", 30, "credits"),
    ("ElevenMusic", "elevenmusic.io/", "elevenlabs.io/blog/music-v2-5-model", "song", "day", 5, "lossless"),
    ("AIVA", "www.aiva.ai/", "www.aiva.ai/t/ai-music-generation/", "track", "month", 3, "downloads"),
    ("Soundful", "soundful.com/", "soundful.com/license/", "track", "month", 1, "mp3"),
    ("Soundverse", "www.soundverse.ai/", "www.soundverse.ai/features/soundverse-v6", "song", "start", 1000, "tokens"),
    ("Tad AI", "tad.ai/", "tad.ai/pricing", "song", "free", 21, "credits"),
    ("Boomy", "boomy.com/", "boomy.com/about", "track", "free", 25, "saves"),
    ("Mubert Render", "mubert.com/render", "mubert.com/render/faq", "track", "free", None, "profile"),
    ("Loudly", "www.loudly.com/", "www.loudly.com/faq", "track", "free", None, "trial"),
    ("Mureka", "www.mureka.ai/", "www.mureka.ai/subscribe", "song", "free", None, "trial"),
    ("TopMediai", "www.topmediai.com/ai-music-generator/", "www.topmediai.com/support/ai-music-generator/", "song", "start", None, "credits"),
    ("BandLab SongStarter", "www.bandlab.com/songstarter", "www.bandlab.com/songstarter", "track", "free", None, "idea"),
]

LABELS = {
    "all": ("Барлығы", "Все", "All"),
    "song": ("Ән және вокал", "Песни и вокал", "Songs & vocals"),
    "track": ("Бит және фон", "Биты и фон", "Beats & backing"),
    "day": ("Күн сайын", "Ежедневно", "Daily"),
    "month": ("Ай сайын", "Ежемесячно", "Monthly"),
    "year": ("Жыл сайын", "Ежегодно", "Yearly"),
    "free": ("Тегін сынау", "Пробный доступ", "Free access"),
    "start": ("Тіркелгенде", "При регистрации", "On signup"),
    "credits": ("кредит", "кредитов", "credits"),
    "tokens": ("токен", "токенов", "tokens"),
    "downloads": ("жүктеу", "скачивания", "downloads"),
    "mp3": ("MP3 жүктеу", "скачивание MP3", "MP3 download"),
    "lossless": ("Lossless жүктеу", "скачиваний без потерь", "lossless downloads"),
    "udio": ("кредит · айына 100 шегі", "кредитов · лимит 100 в месяц", "credits · 100 monthly cap"),
    "saves": ("сақтау · жүктеусіз", "сохранений · без скачивания", "saves · no downloads"),
    "profile": ("Лимит профильде", "Лимит в профиле", "See profile for limit"),
    "trial": ("Лимитті сайттан қараңыз", "Лимит на сайте", "See site for limit"),
    "idea": ("Музыкалық идеялар", "Музыкальные идеи", "Music ideas"),
    "terms": ("Шарттары", "Условия", "Terms"),
    "open": ("Музыка жасау", "Создать музыку", "Make music"),
    "renew": ("Жаңаратын лимит", "Обновляемый лимит", "Recurring allowance"),
}


def label(key):
    return LABELS[key][{"kk": 0, "ru": 1, "en": 2}[locale()]]


def choices():
    return [{"name": row[0], "url": "https://" + row[1]} for row in CATALOG]


def render(local):
    st.markdown(f'<div class="studio-hero"><h1 class="studio-title">{label("open")}</h1></div>', unsafe_allow_html=True)
    st.caption(local("Стиль мен мәтінді көшіріп, сервиске өзіңіз қойыңыз. Сілтемелер мәтінді жібермейді.",
                     "Скопируйте стиль и текст, затем вставьте их на сайте. Ссылки не передают текст.",
                     "Copy your style and lyrics, then paste them on the site. Links send no text."))
    category = st.radio(label("open"), ["all", "song", "track"], format_func=label, horizontal=True,
                        key="music_category", label_visibility="collapsed")
    repeat = st.checkbox(label("renew"), key="music_renew")
    cards = []
    for name, url, source, group, period, qty, unit in CATALOG:
        if category not in ("all", group) or (repeat and period not in ("day", "month", "year")):
            continue
        allowance = (str(qty) + " " if qty else "") + label(unit)
        if qty is None and unit == "credits":
            allowance = local("Тегін кредиттер", "Бесплатные кредиты", "Free credits")
        cards.append(f'<article><small>{label(group)} · {label(period)}</small>'
                     f'<a href="https://{url}" target="_blank" rel="noopener noreferrer">{escape(name)} ↗</a>'
                     f'<span>{allowance}</span><a href="https://{source}" target="_blank" rel="noopener noreferrer">'
                     f'{label("terms")} ↗</a></article>')
    st.caption(local("Кредит саны ән санына тең болмауы мүмкін. Тегін жүктеу, құпиялылық және қолдану шарттарын тексеріңіз.",
                     "Кредиты и песни считаются по-разному. Проверьте условия скачивания, приватности и использования.",
                     "Credits are not song counts. Check download, privacy and usage terms."))
    st.markdown('<div class="music-grid">' + "".join(cards) + '</div>', unsafe_allow_html=True)
    st.caption(local("Лимиттер тексерілген күн", "Лимиты проверены", "Limits checked") + " · 18.12.2026")
