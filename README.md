# econ-final-study
a site to study villanova intro to micro, vibe coded by claude, with all questions human written


## Question bank format

Questions live in `data/` as JSON files, one file per source document (e.g. `data/C3_quiz.json`, `data/Test1.json`). Each file is a list of questions. Diagrams are in `images/`, named after the question id. All questions are multiple choice (true/false uses A = True, B = False).

| Field | Meaning |
|---|---|
| `id` | Unique id, e.g. `C3Q-07` (C3 quiz Q7) or `T1-49` (Test 1 Q49) |
| `question` | Question text. Tables are markdown inside this text |
| `choices` | List of `{letter, text}` |
| `correct_letter`, `correct_text` | Correct answer from the source's answer key, with full text |
| `chapter` | Chapter tag (C1, C2, ...). The only topic tag |
| `source_type` | `quiz` or `exam` |
| `source` | `C3 quiz`, `Test 1`, `Test 2`, `Test 3`, or `Exam C12-C13-C20` |
| `source_number` | Question number in that source doc |

Optional fields, only present when used: `image` (path), `lock_choices` (`true` when the choices refer to each other, e.g. "all of these", "none of the above", "both A and B"; the site must keep their original order instead of shuffling), `dup_group` (string; marks questions that are duplicates of each other. A generated practice test may include at most one question per group, the exam copy preferred. Replaying an exam or quiz ignores it), `flag` (a visual could not be extracted, or the key and choices disagree).

**How it is used.** The exam group is not stored; it is derived from `chapter` (C1-C3 = exam 1, C4-C6 = exam 2, C9-C11 = exam 3, C12/C13/C20 = exam 4). Chapter sliders and exam-style practice tests both work from the chapter tag, and any question, quiz or exam, can be pulled in. To replay an exact exam, filter by `source` and sort by `source_number`.


## The site

`index.html`, `styles.css` and `app.js` at the repo root make up the study site (plain HTML/CSS/JS, no build step). It loads `data/*.json` and `images/` by relative path, so it must be opened through a web address or a local server (`python3 -m http.server`), not by double-clicking the file. History and any unfinished test are saved in the browser (localStorage).
