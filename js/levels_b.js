// Levels 6-10 (used by dungeons with more than 5 floors).
const T = (call, expect, o = {}) => ({ call, expect, ...o });

export const MORE_LEVELS = [
  // ───────────────────────────── LEVEL 6 ─────────────────────────────
  {
    id: 6,
    name: 'Library of Lists',
    subtitle: 'Level 6 · Slicing, Chunks & Matrices',
    intro: 'Endless shelves, endless lists. Indexes lie, slices betray, and one wrong bound swallows an element.',
    theme: { wall: [118, 98, 78], floor: [96, 76, 58], fog: 0x0c0804, fogDensity: 0.05, torch: 0xffc766, ambient: 0x3a2814, accent: 0xffd98a },
    monsters: [
      {
        id: 'l6m1', name: 'Slice Mantis', kind: 'spider', color: 0x4a6a2a, glow: 0xd4ff5a, pos: [-1.8, -5],
        title: 'The Greedy Slice',
        story: 'The mantis slices the last n books off a shelf, but when n is 0 it grabs the whole shelf.',
        task: 'last_n(items, n) returns the last n items. n <= 0 gives []. If n is larger than the list, return the whole list.',
        code: `def last_n(items, n):
    return items[-n:]

print(last_n([1, 2, 3, 4], 2))
`,
        tests: [T('last_n([1, 2, 3, 4], 2)', '[3, 4]'), T('last_n([1, 2, 3], 0)', '[]'), T('last_n([1, 2], 5)', '[1, 2]')],
      },
      {
        id: 'l6m2', name: 'Chunk Worm', kind: 'centipede', color: 0x7a4a2a, glow: 0xffa04a, pos: [2, -13],
        title: 'The Lost Last Chunk',
        story: 'It cuts shelves into equal chunks, and always forgets the last crumb.',
        task: 'chunk(items, size) splits a list into lists of at most `size` items: chunk([1,2,3,4,5], 2) == [[1,2],[3,4],[5]].',
        code: `def chunk(items, size):
    out = []
    for i in range(0, len(items) - size, size):
        out.append(items[i:i + size])
    return out

print(chunk([1, 2, 3, 4, 5], 2))
`,
        tests: [T('chunk([1, 2, 3, 4, 5], 2)', '[[1, 2], [3, 4], [5]]'), T('chunk([1, 2, 3, 4], 2)', '[[1, 2], [3, 4]]'), T('chunk([], 3)', '[]')],
      },
      {
        id: 'l6m3', name: 'Dedupe Specter', kind: 'wasp', color: 0xd8d0b8, glow: 0xb8a8ff, pos: [-1.5, -22], fog: true,
        title: 'The Scrambled Shelf (print debugging!)',
        story: 'A fog specter that shuffles your books. Its tests are hidden.',
        task: 'unique(items) removes duplicates but KEEPS the order of first appearance: unique([3,1,3,2,1]) == [3,1,2].',
        code: `def unique(items):
    return list(set(items))

print(unique([3, 1, 3, 2, 1]))
`,
        tests: [
          T('unique([3, 1, 3, 2, 1])', '[3, 1, 2]', { hidden: true }),
          T('unique(["b", "a", "b"])', '["b", "a"]', { hidden: true }),
          T('unique([])', '[]', { hidden: true }),
        ],
      },
    ],
    boss: {
      id: 'l6boss', name: 'Matrix Golem', kind: 'boss', color: 0x6a4a2a, glow: 0xffc84a, pos: [0, -52], bugs: 4,
      title: 'Boss: The Matrix Golem',
      story: 'Built from rows and columns. Four heads, four bugs.',
      task: 'transpose(m) swaps rows and columns (works for non-square). diagonal(m) sums the main diagonal. rotate(items, k) rotates left by k (k may exceed the length). merge_sorted(a, b) merges two sorted lists into one sorted list.',
      code: `def transpose(m):
    return [[m[r][c] for r in range(len(m[0]))] for c in range(len(m))]


def diagonal(m):
    return sum(m[i][i] for i in range(1, len(m)))


def rotate(items, k):
    return items[k:] + items[:k]


def merge_sorted(a, b):
    i = j = 0
    out = []
    while i < len(a) and j < len(b):
        if a[i] <= b[j]:
            out.append(a[i])
            i += 1
        else:
            out.append(b[j])
            j += 1
    return out
`,
      tests: [
        T('transpose([[1, 2, 3], [4, 5, 6]])', '[[1, 4], [2, 5], [3, 6]]', { group: 0, label: 'transpose' }),
        T('transpose([[1, 2], [3, 4]])', '[[1, 3], [2, 4]]', { group: 0, label: 'transpose' }),
        T('diagonal([[1, 2], [3, 4]])', '5', { group: 1, label: 'diagonal' }),
        T('diagonal([[7]])', '7', { group: 1, label: 'diagonal' }),
        T('rotate([1, 2, 3, 4], 1)', '[2, 3, 4, 1]', { group: 2, label: 'rotate' }),
        T('rotate([1, 2, 3], 5)', '[3, 1, 2]', { group: 2, label: 'rotate (k > len)' }),
        T('rotate([], 3)', '[]', { group: 2, label: 'rotate (empty)' }),
        T('merge_sorted([1, 4], [2, 3, 9])', '[1, 2, 3, 4, 9]', { group: 3, label: 'merge_sorted' }),
        T('merge_sorted([], [1])', '[1]', { group: 3, label: 'merge_sorted' }),
      ],
      headNames: ['transpose()', 'diagonal()', 'rotate()', 'merge_sorted()'],
    },
    clues: [
      { id: 'l6c1', for: 'l6m1', pos: [4.7, -9], text: 'items[-0:] is the same as items[0:], the whole list. Handle n <= 0 separately.' },
      { id: 'l6c2', for: 'l6m2', pos: [-4.7, -17], text: 'range(0, len(items) - size, size) stops too early. Where should the range end?' },
      { id: 'l6c3', for: 'l6m3', pos: [4.7, -26], text: 'A set has no order. Walk the list and keep a "seen" set, appending only new items.' },
      { id: 'l6c4', for: 'l6boss', pos: [-4.7, -31], text: 'Swap the two range() bounds in transpose. The diagonal starts at index 0. Use k % len(items) (guard the empty list). After the loop, append what is left of a and b.' },
    ],
  },

  // ───────────────────────────── LEVEL 7 ─────────────────────────────
  {
    id: 7,
    name: 'Tomb of Exceptions',
    subtitle: 'Level 7 · Errors, Retries & Validation',
    intro: 'Pharaohs sealed their tombs with traps. Here the traps are exceptions, and the wrong except catches nothing.',
    theme: { wall: [128, 110, 78], floor: [104, 88, 62], fog: 0x0e0a04, fogDensity: 0.05, torch: 0xffb83a, ambient: 0x3a3012, accent: 0xffd24a },
    monsters: [
      {
        id: 'l7m1', name: 'Zero Scarab', kind: 'beetle', color: 0x2a4a6a, glow: 0x4ad4ff, pos: [-1.8, -5],
        title: 'The Wrong Catch',
        story: 'It divides treasure, but the zero trap still kills it.',
        task: 'safe_divide(a, b) returns a / b, or None if b is zero.',
        code: `def safe_divide(a, b):
    try:
        return a / b
    except ValueError:
        return None

print(safe_divide(6, 3))
`,
        tests: [T('safe_divide(6, 3)', '2'), T('safe_divide(1, 0)', 'None'), T('safe_divide(0, 5)', '0')],
      },
      {
        id: 'l7m2', name: 'Parse Cobra', kind: 'centipede', color: 0x5a6a2a, glow: 0xb4ff4a, pos: [2, -13],
        title: 'The Silent Failure',
        story: 'It swallows the error but forgets to give anything back.',
        task: 'to_int(text, default=0) converts text to an int, or returns `default` when it is not a valid integer.',
        code: `def to_int(text, default=0):
    try:
        return int(text)
    except ValueError:
        pass

print(to_int("42"))
`,
        tests: [T('to_int("42")', '42'), T('to_int("x")', '0'), T('to_int("x", -1)', '-1'), T('to_int(" 7 ")', '7')],
      },
      {
        id: 'l7m3', name: 'Mean Phantom', kind: 'larva', color: 0x7a6a4a, glow: 0xffe08a, pos: [-1.5, -22], fog: true,
        title: 'The Wrong Divisor (print debugging!)',
        story: 'Another fog phantom: hidden tests. What does it divide by?',
        task: 'average_valid(values) averages only the values that can be converted with int(). Strings like "x" are ignored. If nothing is valid, return 0.',
        code: `def average_valid(values):
    total = 0
    for v in values:
        try:
            total += int(v)
        except ValueError:
            continue
    return total / len(values)

print(average_valid(["2", "x", "4"]))
`,
        tests: [
          T('average_valid(["2", "x", "4"])', '3', { hidden: true }),
          T('average_valid(["x"])', '0', { hidden: true }),
          T('average_valid([1, 2, 3])', '2', { hidden: true }),
        ],
      },
    ],
    boss: {
      id: 'l7boss', name: 'Exception Lich', kind: 'boss', color: 0x5a4a2a, glow: 0x6aff8a, pos: [0, -52], bugs: 3,
      title: 'Boss: The Exception Lich',
      story: 'Raise the right errors, retry the right calls, and parse the right text.',
      task: 'validate_age(age): must be an int from 0 to 150, otherwise raise ValidationError; returns the age. retry(func, times): call func until it succeeds (max `times` attempts); if every attempt fails, raise the LAST error. parse_kv("a=1, b=2") -> {"a": "1", "b": "2"}; values may contain "=".',
      code: `class ValidationError(Exception):
    pass


def validate_age(age):
    if not isinstance(age, int) or age < 0 and age > 150:
        raise ValidationError("bad age")
    return age


def retry(func, times):
    for attempt in range(times):
        try:
            return func()
        except Exception:
            pass


def parse_kv(text):
    result = {}
    for pair in text.split(","):
        key, value = pair.split("=")
        result[key.strip()] = value.strip()
    return result
`,
      tests: [
        T('validate_age(30)', '30', { group: 0, label: 'validate_age ok' }),
        T('validate_age(-1)', 'None', { group: 0, label: 'validate_age(-1)', raises: 'ValidationError' }),
        T('validate_age(200)', 'None', { group: 0, label: 'validate_age(200)', raises: 'ValidationError' }),
        T('validate_age("x")', 'None', { group: 0, label: 'validate_age("x")', raises: 'ValidationError' }),
        T('retry(flaky, 5)', "'ok'", { group: 1, label: 'retry succeeds', setup: "calls = []\ndef flaky():\n    calls.append(1)\n    if len(calls) < 3:\n        raise RuntimeError('no')\n    return 'ok'" }),
        T('retry(bad, 2)', 'None', { group: 1, label: 'retry gives up', raises: 'RuntimeError', setup: "def bad():\n    raise RuntimeError('x')" }),
        T('parse_kv("a=1, b=2")', '{"a": "1", "b": "2"}', { group: 2, label: 'parse_kv' }),
        T('parse_kv("url=x=y")', '{"url": "x=y"}', { group: 2, label: 'parse_kv (= in value)' }),
      ],
      headNames: ['validate_age()', 'retry()', 'parse_kv()'],
    },
    clues: [
      { id: 'l7c1', for: 'l7m1', pos: [4.7, -9], text: 'Dividing by zero raises ZeroDivisionError, not ValueError.' },
      { id: 'l7c2', for: 'l7m2', pos: [-4.7, -17], text: 'Inside the except block, return the default.' },
      { id: 'l7c3', for: 'l7m3', pos: [4.7, -26], text: 'Count how many values were valid, and divide by that count (watch for zero).' },
      { id: 'l7c4', for: 'l7boss', pos: [-4.7, -31], text: '"or ... and" mixes precedence: check each bad case with or. Remember the last exception and raise it after the loop. split("=", 1) splits only once.' },
    ],
  },
];