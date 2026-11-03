# Translation source format

Expanded English Tarot `meaning` text lives in `cards.en.json`. Vietnamese
keeps the compact reviewed files already in this directory. Other English
content lives in the original SQLite tables.

After editing a card meaning, run `python database/scripts/build_meaning_migration.py`
and `python database/scripts/build_database.py` from the repository root. The
v9 migration updates both fresh and previously installed databases.

Simplified Chinese (`zh-CN`, 简体中文) includes the interface, reading UI,
78 Tarot cards, 12 zodiac profiles and all 36 period readings. Regenerate it
with `python database/scripts/build_translations.py`, then rebuild the database.
The generated v10 migration adds this pack to existing installations without
changing other languages. Device codes `zh`, `zh-Hans` and `zh-SG` resolve to
Simplified Chinese; users can also select it in onboarding or Settings.

The expanded non-English meanings were drafted with translation assistance and
spot-edited for terminology, tone, and obvious literal errors. A native-speaker
editorial pass is still needed for publication-quality copy in every locale.

For every additional locale `<locale>`, add all three files together:

- `cards.<locale>.json`: 78 card IDs, each containing `name`, `meaning`, `advice`, and `yesNoMeaning`.
- `zodiac.<locale>.json`: 12 sign IDs with the same ten fields as `zodiac.vi.json`.
- `horoscope.<locale>.json`: 12 sign IDs; every sign contains `day`, `week`, and `year`, and every period contains `overview`, `love`, `career`, `finance`, `wellbeing`, and `guidance`.

Interface catalogues live in `app/src/locales/<locale>.json`; source-keyed reading UI catalogues live in `app/src/locales/reading.<locale>.json`. Preserve every `{placeholder}` exactly.

Run `python database/scripts/build_translations.py` and `npm run verify` from the documented directories. The generator rejects unknown locales, missing IDs, missing periods, extra fields, and empty strings. Add a locale to `PUBLISHED_LOCALES` only after all catalogues pass native layout QA.
