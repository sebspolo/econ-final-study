# econ-final-study
a site to study villanova intro to micro, vibe coded by claude, with all questions human written


## Question bank format

Questions live in `data/` as JSON files, one file per source document (for example `data/C3_quiz.json` and `data/Test1_C3.json`). Each file is a list of questions. Diagrams are in `images/`, named after the question id. All questions are multiple choice (true/false questions use A = True, B = False).

Fields on each question:

| Field | Meaning |
|---|---|
| `id` | Unique id, e.g. `C3Q-07` (C3 quiz, Q7) or `T1-49` (Test 1, Q49) |
| `question` | Question text. Tables are written in markdown inside this text |
| `choices` | List of `{letter, text}` |
| `correct_letter`, `correct_text` | Correct answer from the source's answer key, with the full text |
| `chapter` | Chapter tag (C1, C2, ...) |
| `exam` | `quiz`, `Test 1`, `Test 2`, `Test 3`, or `Exam C12-C13-C20` |
| `source_type` | `quiz` or `exam` |
| `source_file`, `source_question_number` | Where it came from |
| `image` | Path to the image, or `null` |
| `needs_image` | `true` if a visual exists that could not be extracted (see `notes`) |
| `ambiguous_chapters` | Other chapters the question could belong to, else `[]` |
| `notes` | Anything odd about the question |
