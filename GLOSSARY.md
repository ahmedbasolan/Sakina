# Sakina

Sakina is an Islamic spiritual companion app: it meets a believer's mood with a
verse, a hadith and a short reflection, and walks them through multi-day journeys.

## Languages

**App language**:
The language Sakina's interface speaks: buttons, menus, settings, alerts,
notifications, dates. It follows the phone language unless the user picks one.
_Avoid_: UI language, locale, primary language

**Supported language**:
A language offered in Sakina's language picker. A language becomes supported only
once every interface line is translated and has passed native review.
_Avoid_: available language, enabled language

**Verse order**:
Whether a verse shows its Arabic or its translation first. It is not a language
setting and never changes the app language.
_Avoid_: primary language, language preference

**Phone language**:
The language set in the phone's own settings, which the app language follows by
default.
_Avoid_: system language, device locale

**Language override**:
The user's own choice of app language in Sakina's settings, which wins over the
phone language.
_Avoid_: language preference

**Translation edition**:
A published translation of the Quran or of a hadith collection, named by its
translator or publishing body, that Sakina has permission to use. Verse and hadith
text is only ever shown in a translation edition, never in a translation Sakina
made; where none exists for a language, the English edition is shown and labelled.
_Avoid_: translation (on its own), machine translation

**Sakina writing**:
Text Sakina authors itself: reflections, journey lessons, verse notes, practice
steps. It is translated later than the interface, one journey at a time.
_Avoid_: content, commentary, copy

**Native review**:
A check of a translated draft by a native-speaking Muslim before it ships.
_Avoid_: proofread, QA
