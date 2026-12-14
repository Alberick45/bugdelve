// Level 10.
const T = (call, expect, o = {}) => ({ call, expect, ...o });

export const FINAL_LEVELS = [
  {
    id: 10,
    name: 'The Core',
    subtitle: 'Level 10 · Classic Algorithms',
    intro: 'The heart of the machine. Old problems, subtle bugs, five heads. This is the last floor.',
    theme: { wall: [72, 84, 100], floor: [50, 60, 76], fog: 0x02060c, fogDensity: 0.055, torch: 0x5ad2ff, ambient: 0x0c2036, accent: 0x7ae0ff, runes: true },
    monsters: [
      {
        id: 'l10m1', name: 'Basilisk of Search', kind: 'centipede', color: 0x2a5a6a, glow: 0x4affea, pos: [-1.8, -5],
        title: 'The Missed Middle',
        story: 'It halves the search space forever, and stops one step early.',
        task: 'bsearch(items, target) binary-searches a SORTED list and returns the index, or -1.',
        code: `def bsearch(items, target):
    lo, hi = 0, len(items) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if items[mid] == target:
            return mid
        if items[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

print(bsearch([1, 3, 5, 7, 9], 7))
`,
        tests: [T('bsearch([1, 3, 5, 7, 9], 9)', '4'), T('bsearch([1], 1)', '0'), T('bsearch([1, 3], 4)', '-1'), T('bsearch([], 1)', '-1')],
      },
      {
        id: 'l10m2', name: 'Anagram Hydra', kind: 'spider', color: 0x4a2a6a, glow: 0xd86aff, pos: [2, -13],
        title: 'The Picky Hydra',
        story: 'It only recognises anagrams when the letters line up perfectly.',
        task: 'is_anagram(a, b) ignores case and spaces: "Listen"/"Silent" and "dormitory"/"dirty room" are anagrams.',
        code: `def is_anagram(a, b):
    return sorted(a) == sorted(b)

print(is_anagram("listen", "silent"))
`,
        tests: [T('is_anagram("Listen", "Silent")', 'True'), T('is_anagram("dormitory", "dirty room")', 'True'), T('is_anagram("abc", "abd")', 'False')],
      },
      {
        id: 'l10m3', name: 'Roman Reaper', kind: 'wasp', color: 0x5a5a6a, glow: 0xff6a6a, pos: [-1.5, -22], fog: true,
        title: 'The Missing Numerals (print debugging!)',
        story: 'Fog again. The reaper only knows seven numerals and misses the clever ones.',
        task: 'to_roman(n) converts 1..3999 to Roman numerals: 4 -> "IV", 9 -> "IX", 58 -> "LVIII", 1994 -> "MCMXCIV".',
        code: `def to_roman(n):
    pairs = [(1000, "M"), (500, "D"), (100, "C"), (50, "L"), (10, "X"), (5, "V"), (1, "I")]
    out = ""
    for value, symbol in pairs:
        while n >= value:
            out += symbol
            n -= value
    return out

print(to_roman(58))
`,
        tests: [
          T('to_roman(4)', '"IV"', { hidden: true }),
          T('to_roman(9)', '"IX"', { hidden: true }),
          T('to_roman(58)', '"LVIII"', { hidden: true }),
          T('to_roman(1994)', '"MCMXCIV"', { hidden: true }),
        ],
      },
    ],
    boss: {
      id: 'l10boss', name: 'The Core Daemon', kind: 'boss', color: 0x2a3a5a, glow: 0x5ae0ff, pos: [0, -52], bugs: 5,
      title: 'Boss: The Core Daemon',
      story: 'The last boss. Five classic functions, five hidden bugs.',
      task: 'is_prime(n). fizzbuzz(n) -> list of strings for 1..n (multiples of 15 -> "FizzBuzz"). gcd(a, b). top_words(text, k): the k most common words (lowercase); ties alphabetical. balanced(s): are the parentheses balanced AND properly ordered?',
      code: `def is_prime(n):
    for i in range(2, int(n ** 0.5)):
        if n % i == 0:
            return False
    return True


def fizzbuzz(n):
    out = []
    for i in range(1, n + 1):
        if i % 3 == 0:
            out.append("Fizz")
        elif i % 5 == 0:
            out.append("Buzz")
        elif i % 15 == 0:
            out.append("FizzBuzz")
        else:
            out.append(str(i))
    return out


def gcd(a, b):
    while b:
        a, b = b, a % b
    return b


def top_words(text, k):
    counts = {}
    for w in text.lower().split():
        counts[w] = counts.get(w, 0) + 1
    ranked = sorted(counts, key=lambda w: counts[w])
    return ranked[:k]


def balanced(s):
    depth = 0
    for ch in s:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
    return depth == 0
`,
      tests: [
        T('is_prime(7)', 'True', { group: 0, label: 'is_prime' }),
        T('is_prime(9)', 'False', { group: 0, label: 'is_prime' }),
        T('is_prime(25)', 'False', { group: 0, label: 'is_prime' }),
        T('fizzbuzz(5)', "['1', '2', 'Fizz', '4', 'Buzz']", { group: 1, label: 'fizzbuzz' }),
        T('fizzbuzz(15)[-1]', "'FizzBuzz'", { group: 1, label: 'fizzbuzz' }),
        T('gcd(12, 18)', '6', { group: 2, label: 'gcd' }),
        T('gcd(7, 3)', '1', { group: 2, label: 'gcd' }),
        T('top_words("b a b c a b", 2)', "['b', 'a']", { group: 3, label: 'top_words' }),
        T('top_words("c b a", 3)', "['a', 'b', 'c']", { group: 3, label: 'top_words (ties)' }),
        T('balanced("(())")', 'True', { group: 4, label: 'balanced' }),
        T('balanced(")(")', 'False', { group: 4, label: 'balanced' }),
        T('balanced("(()")', 'False', { group: 4, label: 'balanced' }),
      ],
      headNames: ['is_prime()', 'fizzbuzz()', 'gcd()', 'top_words()', 'balanced()'],
    },
    clues: [
      { id: 'l10c1', for: 'l10m1', pos: [4.7, -9], text: 'A one-element range has lo == hi, and it still needs checking. Which loop condition allows that?' },
      { id: 'l10c2', for: 'l10m2', pos: [-4.7, -17], text: 'Normalise both strings first: lowercase, then remove spaces.' },
      { id: 'l10c3', for: 'l10m3', pos: [4.7, -26], text: 'Add the subtractive pairs (900, 400, 90, 40, 9, 4) to the table, in descending order.' },
      { id: 'l10c4', for: 'l10boss', pos: [-4.7, -31], text: 'range needs +1 at the end. Check %15 first. gcd should return a. Sort by (-count, word). Closing before opening is invalid: depth must never go below 0.' },
    ],
  },
];