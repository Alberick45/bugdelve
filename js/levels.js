import { MORE_LEVELS } from './levels_b.js';
import { LATE_LEVELS } from './levels_c.js';
import { FINAL_LEVELS } from './levels_d.js';
// Level data for Debug Depths.
// Each monster = one buggy Python program + tests. Boss = several bugs, each test tagged with a `group`
// (one group = one bug = one head/eye of the boss).
const T = (call, expect, o = {}) => ({ call, expect, ...o });

const BASE_LEVELS = [
  // ───────────────────────────── LEVEL 1 ─────────────────────────────
  {
    id: 1,
    name: 'The Crypt Gate',
    subtitle: 'Level 1 · Loops & Off-by-Ones',
    intro:
      'You step through the topmost gate. Small bugs crawl the hall. Squash them all to open the boss gate. Find the glowing scrolls for hints.',
    theme: {
      wall: [118, 112, 104], floor: [92, 88, 84], fog: 0x0b0907, fogDensity: 0.045,
      torch: 0xff9a3c, ambient: 0x3a2a1c, accent: 0xffb35c,
    },
    monsters: [
      {
        id: 'l1m1', name: 'Off-by-One Beetle', kind: 'beetle', color: 0x5d7a2e, glow: 0xb6ff3c, pos: [-1.8, -5],
        title: 'The Missing Number',
        story: 'This beetle was supposed to count from 1 up to n. Somehow it always loses the last number.',
        task: 'numbers_up_to(n) must return the list [1, 2, ..., n].',
        code: `def numbers_up_to(n):
    result = []
    for i in range(1, n):
        result.append(i)
    return result

print(numbers_up_to(5))
`,
        tests: [
          T('numbers_up_to(10)', 'list(range(1, 11))'),
          T('numbers_up_to(1)', '[1]'),
          T('numbers_up_to(0)', '[]'),
        ],
      },
      {
        id: 'l1m2', name: 'Sum Slug', kind: 'larva', color: 0x8a6a3a, glow: 0xffd34a, pos: [2, -13],
        title: 'The Forgetful Slug',
        story: 'The slug eats numbers but forgets what it ate before.',
        task: 'total(nums) must return the sum of every number in the list.',
        code: `def total(nums):
    s = 0
    for n in nums:
        s = n
    return s

print(total([1, 2, 3]))
`,
        tests: [
          T('total([1, 2, 3, 4])', '10'),
          T('total([])', '0'),
          T('total([-5, 5, 10])', '10'),
        ],
      },
      {
        id: 'l1m3', name: 'Shout Wasp', kind: 'wasp', color: 0xc9a227, glow: 0xff5a2a, pos: [-1.5, -22],
        title: 'The Silent Wasp',
        story: 'It tries to SHOUT words but all it does is buzz an error.',
        task: 'shout(word) must return the word in UPPERCASE followed by "!".',
        code: `def shout(word):
    return word.upper + "!"

print(shout("hello"))
`,
        tests: [T('shout("hi")', '"HI!"'), T('shout("debug")', '"DEBUG!"'), T('shout("")', '"!"')],
      },
    ],
    boss: {
      id: 'l1boss', name: 'Loop Hydra', kind: 'boss', color: 0x3a5a2a, glow: 0xff3030, pos: [0, -52], bugs: 3,
      title: 'Boss: The Loop Hydra',
      story: 'Three heads, three bugs. Slay every head to proceed.',
      task: 'evens(nums) keeps even numbers. average(nums) is the true average (2.5, not 2). count_vowels(text) counts a, e, i, o, u in either case.',
      code: `def evens(nums):
    return [n for n in nums if n % 2 == 1]


def average(nums):
    return sum(nums) // len(nums)


def count_vowels(text):
    count = 0
    for ch in text:
        if ch in "aeiou":
            count += 1
    return count
`,
      tests: [
        T('evens([1, 2, 3, 4, 5, 6])', '[2, 4, 6]', { group: 0, label: 'evens' }),
        T('evens([7, 9])', '[]', { group: 0, label: 'evens' }),
        T('average([1, 2, 3, 4])', '2.5', { group: 1, label: 'average' }),
        T('average([10, 20])', '15', { group: 1, label: 'average' }),
        T('count_vowels("Programming Is Awesome")', '8', { group: 2, label: 'count_vowels' }),
        T('count_vowels("xyz")', '0', { group: 2, label: 'count_vowels' }),
      ],
      headNames: ['evens()', 'average()', 'count_vowels()'],
    },
    clues: [
      { id: 'l1c1', for: 'l1m1', pos: [4.7, -9], text: 'range(1, n) stops BEFORE n. How do you include n itself?' },
      { id: 'l1c2', for: 'l1m2', pos: [-4.7, -17], text: 'The line "s = n" overwrites s each time. What operator adds to a variable?' },
      { id: 'l1c3', for: 'l1m3', pos: [4.7, -26], text: 'upper is a method. Methods need parentheses to actually run.' },
      { id: 'l1c4', for: 'l1boss', pos: [-4.7, -31], text: 'Odd means n % 2 == 1. // is floor division; plain / divides precisely. Lowercase the character first.' },
    ],
  },

  // ───────────────────────────── LEVEL 2 ─────────────────────────────
  {
    id: 2,
    name: 'Catacombs of Keys',
    subtitle: 'Level 2 · Strings, Dicts & Mutability',
    intro: 'Cold bones and colder bugs. Dictionaries and defaults hide nastier tricks here.',
    theme: {
      wall: [100, 108, 112], floor: [78, 86, 90], fog: 0x070b10, fogDensity: 0.05,
      torch: 0x6fb8ff, ambient: 0x1c2a3a, accent: 0x8fd0ff,
    },
    monsters: [
      {
        id: 'l2m1', name: 'Mutable Spider', kind: 'spider', color: 0x2c2f3a, glow: 0x9a6bff, pos: [-1.8, -5],
        title: 'The Shared Web',
        story: 'Every call to this function feeds the SAME bag. The spider hoards everything.',
        task: 'add_item(item, bag=None) returns a bag (list) with item added. Each call without a bag must start with a NEW empty bag.',
        code: `def add_item(item, bag=[]):
    bag.append(item)
    return bag

print(add_item("a"))
print(add_item("b"))
`,
        tests: [
          T('[add_item("a"), add_item("b")]', '[["a"], ["b"]]'),
          T('add_item("c", ["x"])', '["x", "c"]'),
        ],
      },
      {
        id: 'l2m2', name: 'Key Centipede', kind: 'centipede', color: 0x6b2a2a, glow: 0xff6a3c, pos: [2, -13],
        title: 'The Missing Key',
        story: 'It counts words, but explodes on the first new one.',
        task: 'word_count(text) returns a dict of {word: how many times it appears}.',
        code: `def word_count(text):
    counts = {}
    for w in text.split():
        counts[w] += 1
    return counts

print(word_count("a b a"))
`,
        tests: [
          T('word_count("a b a")', '{"a": 2, "b": 1}'),
          T('word_count("")', '{}'),
          T('word_count("to be or not to be")', '{"to": 2, "be": 2, "or": 1, "not": 1}'),
        ],
      },
      {
        id: 'l2m3', name: 'Palindrome Moth', kind: 'wasp', color: 0xcfcfd8, glow: 0xaad4ff, pos: [-1.5, -22],
        title: 'The Mirror Moth',
        story: 'It reads the same forwards and backwards, if only it could decide what counts as a letter.',
        task: 'is_palindrome(s) ignores case and anything that is not a letter or digit. "Madam" is a palindrome; "1a2" is not.',
        code: `def is_palindrome(s):
    cleaned = "".join(c for c in s if c.isalpha())
    return cleaned == cleaned[::-1]

print(is_palindrome("Madam"))
`,
        tests: [
          T('is_palindrome("A man, a plan, a canal: Panama")', 'True'),
          T('is_palindrome("Madam")', 'True'),
          T('is_palindrome("race a car")', 'False'),
          T('is_palindrome("1a2")', 'False'),
        ],
      },
    ],
    boss: {
      id: 'l2boss', name: 'Dict Colossus', kind: 'boss', color: 0x3a4660, glow: 0x66ccff, pos: [0, -52], bugs: 4,
      title: 'Boss: The Dict Colossus',
      story: 'It guards the vault inventory. Four heads, four bugs.',
      task: 'merge_inventories(a, b): NEW dict, quantities of shared items are ADDED, a and b are not changed. most_common(inv): item with the largest quantity (None if empty). remove_empty(inv): drop items with quantity 0.',
      code: `def merge_inventories(a, b):
    result = a
    for item, qty in b.items():
        result[item] = qty
    return result


def most_common(inv):
    best = None
    for item in inv:
        if best is None or inv[item] < inv[best]:
            best = item
    return best


def remove_empty(inv):
    for item in inv:
        if inv[item] == 0:
            del inv[item]
    return inv
`,
      tests: [
        T("(lambda a, b: (merge_inventories(a, b), a))({'sword': 1}, {'sword': 5})[1]", "{'sword': 1}", { group: 0, label: 'merge: original untouched' }),
        T("merge_inventories({'sword': 1, 'potion': 2}, {'potion': 3, 'shield': 1})", "{'sword': 1, 'potion': 5, 'shield': 1}", { group: 1, label: 'merge: add quantities' }),
        T("most_common({'a': 2, 'b': 9, 'c': 4})", "'b'", { group: 2, label: 'most_common' }),
        T('most_common({})', 'None', { group: 2, label: 'most_common' }),
        T("remove_empty({'a': 0, 'b': 2, 'c': 0})", "{'b': 2}", { group: 3, label: 'remove_empty' }),
        T("remove_empty({'a': 1})", "{'a': 1}", { group: 3, label: 'remove_empty' }),
      ],
      headNames: ['merge: aliasing', 'merge: quantities', 'most_common()', 'remove_empty()'],
    },
    clues: [
      { id: 'l2c1', for: 'l2m1', pos: [4.7, -9], text: 'A default value is created ONCE, when the function is defined. Use None as the default and create the list inside.' },
      { id: 'l2c2', for: 'l2m2', pos: [-4.7, -17], text: 'A dict raises KeyError for missing keys. counts.get(w, 0) gives a default.' },
      { id: 'l2c3', for: 'l2m3', pos: [4.7, -26], text: 'Two things are missing: lower-casing, and keeping digits (isalnum).' },
      { id: 'l2c4', for: 'l2boss', pos: [-4.7, -31], text: '"result = a" does not copy. dict(a) does. Never delete from a dict while looping over it: loop over list(inv).' },
    ],
  },

  // ───────────────────────────── LEVEL 3 ─────────────────────────────
  {
    id: 3,
    name: 'Flooded Mines',
    subtitle: 'Level 3 · Ciphers, Parsing & Fog',
    intro: 'Water drips in the dark. Some creatures here hide their tests: use print() to see what is going on.',
    theme: {
      wall: [86, 104, 108], floor: [64, 78, 84], fog: 0x050c10, fogDensity: 0.06,
      torch: 0x4fe0c0, ambient: 0x10303a, accent: 0x6ff2d4,
    },
    monsters: [
      {
        id: 'l3m1', name: 'Caesar Crab', kind: 'beetle', color: 0x9a3b2a, glow: 0xffd24a, pos: [-1.8, -5],
        title: 'The Shifting Lock',
        story: 'A rusty cipher lock on its shell. It only understands lowercase letters.',
        task: 'caesar(text, shift) shifts every letter by `shift` (wrapping around the alphabet), keeps case, and leaves other characters alone.',
        code: `def caesar(text, shift):
    out = ""
    for ch in text:
        if ch.isalpha():
            out += chr((ord(ch) - ord("a") + shift) % 26 + ord("a"))
        else:
            out += ch
    return out

print(caesar("abc", 3))
`,
        tests: [
          T('caesar("abc", 3)', '"def"'),
          T('caesar("xyz", 3)', '"abc"'),
          T('caesar("Hello, World!", 13)', '"Uryyb, Jbeyq!"'),
          T('caesar("Khoor", -3)', '"Hello"'),
        ],
      },
      {
        id: 'l3m2', name: 'Parser Piranha', kind: 'centipede', color: 0x2b5d78, glow: 0x57f0ff, pos: [2, -13],
        title: 'The Messy Config',
        story: 'It bites into config strings like "hp=10;mana=5;" and chokes on the last semicolon.',
        task: 'parse_config("hp=10;mana=5;name=orc") returns {"hp": 10, "mana": 5, "name": "orc"}. Numbers become ints, empty pieces are ignored.',
        code: `def parse_config(line):
    config = {}
    for pair in line.split(";"):
        key, value = pair.split("=")
        config[key] = value
    return config

print(parse_config("hp=10;mana=5"))
`,
        tests: [
          T('parse_config("hp=10;mana=5")', '{"hp": 10, "mana": 5}'),
          T('parse_config("name=orc;hp=7;")', '{"name": "orc", "hp": 7}'),
          T('parse_config("")', '{}'),
        ],
      },
      {
        id: 'l3m3', name: 'Fog Eel', kind: 'larva', color: 0x39507a, glow: 0x9a8cff, pos: [-1.5, -22], fog: true,
        title: 'The Hidden Tests (print debugging!)',
        story: 'The eel hides in fog. You can NOT see the tests, only how many fail. Print your way to the truth.',
        task: 'to_binary(n) returns the binary representation of a non-negative integer as a string, e.g. to_binary(5) == "101".',
        code: `def to_binary(n):
    bits = ""
    while n > 0:
        bits = str(n % 2) + bits
        n //= 2
    return bits

print(to_binary(5))
`,
        tests: [
          T('to_binary(5)', '"101"', { hidden: true }),
          T('to_binary(8)', '"1000"', { hidden: true }),
          T('to_binary(1)', '"1"', { hidden: true }),
          T('to_binary(0)', '"0"', { hidden: true }),
        ],
      },
    ],
    boss: {
      id: 'l3boss', name: 'Cipher Kraken', kind: 'boss', color: 0x1e4a5a, glow: 0x5af0d0, pos: [0, -52], bugs: 3,
      title: 'Boss: The Cipher Kraken',
      story: 'A vault door guarded by a three-stage lock. Decode the message, extract the code, check it.',
      task: 'caesar_decode(text, shift) undoes an encryption that shifted letters forward by `shift`. extract_digits(text) returns the digits in the text as an int. unlock(cipher, shift) returns "OPEN" if the decoded number is divisible by 7, otherwise "LOCKED".',
      code: `def caesar_decode(text, shift):
    out = []
    for ch in text:
        if ch.isalpha():
            base = ord("A") if ch.isupper() else ord("a")
            out.append(chr((ord(ch) - base + shift) % 26 + base))
        else:
            out.append(ch)
    return "".join(out)


def extract_digits(text):
    return int("".join(c for c in text if c.isdigit))


def unlock(cipher, shift):
    plain = caesar_decode(cipher, shift)
    code = extract_digits(plain)
    if code % 7:
        return "OPEN"
    return "LOCKED"
`,
      tests: [
        T("caesar_decode('Khoor', 3)", "'Hello'", { group: 0, label: 'caesar_decode' }),
        T("caesar_decode('d', 1)", "'c'", { group: 0, label: 'caesar_decode' }),
        T("extract_digits('gate 4921')", '4921', { group: 1, label: 'extract_digits' }),
        T("extract_digits('a1b2')", '12', { group: 1, label: 'extract_digits' }),
        T("unlock('zzz', 3)", "'OPEN'", { group: 2, label: 'unlock (4921)', setup: "caesar_decode = lambda t, s: 'x'\nextract_digits = lambda t: 4921" }),
        T("unlock('zzz', 3)", "'LOCKED'", { group: 2, label: 'unlock (4922)', setup: "caesar_decode = lambda t, s: 'x'\nextract_digits = lambda t: 4922" }),
      ],
      headNames: ['caesar_decode()', 'extract_digits()', 'unlock()'],
    },
    clues: [
      { id: 'l3c1', for: 'l3m1', pos: [4.7, -9], text: 'ord("a") is the base for lowercase, ord("A") for uppercase. Pick the base based on ch.isupper().' },
      { id: 'l3c2', for: 'l3m2', pos: [-4.7, -17], text: 'Two bugs: skip empty pairs (if not pair: continue) and convert digit-only values with int().' },
      { id: 'l3c3', for: 'l3m3', pos: [4.7, -26], text: 'Add print(to_binary(0)) and see what you get. What does the while loop do when n is 0?' },
      { id: 'l3c4', for: 'l3boss', pos: [-4.7, -31], text: 'Decoding means shifting BACKWARDS. isdigit is a method (call it!). And "if code % 7" is true when the remainder is NOT zero.' },
    ],
  },

  // ───────────────────────────── LEVEL 4 ─────────────────────────────
  {
    id: 4,
    name: 'The Forge',
    subtitle: 'Level 4 · Classes, APIs & State',
    intro: 'Molten rivers light the forge. The bugs here have state, and state is where programs go to die.',
    theme: {
      wall: [86, 70, 66], floor: [60, 52, 50], fog: 0x120604, fogDensity: 0.05,
      torch: 0xff5a1e, ambient: 0x3a1408, accent: 0xff8a3c, lava: true,
    },
    monsters: [
      {
        id: 'l4m1', name: 'Stack Gremlin', kind: 'spider', color: 0x5a2a1a, glow: 0xff7a1e, pos: [-1.8, -5],
        title: 'The Broken Stack',
        story: 'The gremlin\'s stack of plates forgets where it lives and hands out the wrong one first.',
        task: 'Stack: push(x) adds to the top, pop() removes and returns the TOP (last pushed), peek() looks at the top, size() is the count.',
        code: `class Stack:
    def __init__(self):
        items = []

    def push(self, x):
        self.items.append(x)

    def pop(self):
        return self.items.pop(0)

    def peek(self):
        return self.items[-1]

    def size(self):
        return len(self.items)
`,
        tests: [
          T('s.pop()', '2', { setup: 's = Stack()\ns.push(1)\ns.push(2)' }),
          T('(s.size(), s.peek())', '(3, 3)', { setup: 's = Stack()\ns.push(1)\ns.push(2)\ns.push(3)' }),
          T('s.size()', '0', { setup: 's = Stack()' }),
        ],
      },
      {
        id: 'l4m2', name: 'API Gremlin', kind: 'wasp', color: 0x7a3a1a, glow: 0xffa83a, pos: [2, -13],
        title: 'The Wrong Path',
        story: 'It called the API and got JSON back, but it reads the wrong keys.',
        task: 'adult_names() returns the names of users aged 18 OR OLDER from the JSON RESPONSE, in the order given.',
        code: `import json

RESPONSE = '{"status": "ok", "data": {"users": [{"name": "Ana", "age": 31}, {"name": "Bo", "age": 17}, {"name": "Cy", "age": 45}, {"name": "Di", "age": 18}]}}'


def adult_names():
    payload = json.loads(RESPONSE)
    users = payload["users"]
    return [u["name"] for u in users if u["age"] > 18]

print(adult_names())
`,
        tests: [T('adult_names()', '["Ana", "Cy", "Di"]')],
      },
      {
        id: 'l4m3', name: 'Limiter Wisp', kind: 'larva', color: 0x8a4a2a, glow: 0xffe25a, pos: [-1.5, -22],
        title: 'One Call Too Many',
        story: 'A rate limiter that lets exactly one request too many through.',
        task: 'RateLimiter(limit).allow() returns True for the first `limit` calls, then False.',
        code: `class RateLimiter:
    def __init__(self, limit):
        self.limit = limit
        self.calls = 0

    def allow(self):
        if self.calls > self.limit:
            return False
        self.calls += 1
        return True
`,
        tests: [
          T('[r.allow() for _ in range(5)]', '[True, True, True, False, False]', { setup: 'r = RateLimiter(3)' }),
          T('[r.allow() for _ in range(2)]', '[False, False]', { setup: 'r = RateLimiter(0)' }),
        ],
      },
    ],
    boss: {
      id: 'l4boss', name: 'Forge Titan', kind: 'boss', color: 0x4a2a1c, glow: 0xff6a1a, pos: [0, -52], bugs: 4,
      title: 'Boss: The Forge Titan',
      story: 'A bank account forged from molten bugs. Four heads of corruption.',
      task: 'Account: deposit(amount) needs amount > 0 (else ValueError). withdraw(amount) raises ValueError if funds are insufficient and records ("withdraw", amount). transfer(other, amount) moves money to the OTHER account. str(account) looks like "Ana: $10.50".',
      code: `class Account:
    def __init__(self, owner, balance=0):
        self.owner = owner
        self.balance = balance
        self.history = []

    def deposit(self, amount):
        if amount < 0:
            raise ValueError("amount must be positive")
        self.balance += amount
        self.history.append(("deposit", amount))

    def withdraw(self, amount):
        if amount > self.balance:
            raise ValueError("insufficient funds")
        self.balance -= amount
        self.history.append(("deposit", amount))

    def transfer(self, other, amount):
        self.withdraw(amount)
        self.deposit(amount)

    def __str__(self):
        return f"{self.owner}: {self.balance}"
`,
      tests: [
        T("Account('a').deposit(0)", 'None', { group: 0, label: 'deposit(0) must fail', raises: 'ValueError' }),
        T("Account('a').deposit(-5)", 'None', { group: 0, label: 'deposit(-5) must fail', raises: 'ValueError' }),
        T('a.history', "[('withdraw', 20)]", { group: 1, label: 'withdraw history', setup: "a = Account('a', 50)\na.withdraw(20)" }),
        T('(a.balance, b.balance)', '(70, 30)', { group: 2, label: 'transfer', setup: "a = Account('a', 100)\nb = Account('b', 0)\na.transfer(b, 30)" }),
        T("str(Account('Ana', 10.5))", "'Ana: $10.50'", { group: 3, label: '__str__' }),
        T("str(Account('Bo'))", "'Bo: $0.00'", { group: 3, label: '__str__' }),
      ],
      headNames: ['deposit()', 'withdraw()', 'transfer()', '__str__()'],
    },
    clues: [
      { id: 'l4c1', for: 'l4m1', pos: [4.7, -9], text: 'Instance state needs "self." in front. And which end of a list does pop() with no argument remove from?' },
      { id: 'l4c2', for: 'l4m2', pos: [-4.7, -17], text: 'Print the parsed payload and look at its shape: the users are nested one level deeper. Check the comparison operator too (18 counts).' },
      { id: 'l4c3', for: 'l4m3', pos: [4.7, -26], text: 'calls starts at 0. With limit 3, which values of calls should still be allowed?' },
      { id: 'l4c4', for: 'l4boss', pos: [-4.7, -31], text: 'Zero is not a valid deposit. Withdrawals need their own label. transfer should deposit into other. Format with :.2f.' },
    ],
  },

  // ───────────────────────────── LEVEL 5 ─────────────────────────────
  {
    id: 5,
    name: 'The Abyss',
    subtitle: 'Level 5 · Recursion, Sorting & The Root Daemon',
    intro: 'The bottom of everything. One last hall, one last boss with five bugs. Find them all.',
    theme: {
      wall: [74, 62, 92], floor: [52, 46, 66], fog: 0x07040f, fogDensity: 0.055,
      torch: 0xb06aff, ambient: 0x241040, accent: 0xc79aff, runes: true,
    },
    monsters: [
      {
        id: 'l5m1', name: 'Recursion Wyrm', kind: 'centipede', color: 0x4a2a6a, glow: 0xff4ad8, pos: [-1.8, -5],
        title: 'The Endless Descent',
        story: 'It calls itself again and again until the stack collapses.',
        task: 'fib(n) returns the n-th Fibonacci number: fib(0)=0, fib(1)=1, fib(2)=1, fib(10)=55.',
        code: `def fib(n):
    if n == 0:
        return 0
    return fib(n - 1) + fib(n - 2)

print(fib(5))
`,
        tests: [T('fib(0)', '0'), T('fib(1)', '1'), T('fib(10)', '55'), T('[fib(i) for i in range(8)]', '[0, 1, 1, 2, 3, 5, 8, 13]')],
      },
      {
        id: 'l5m2', name: 'Flatten Ghost', kind: 'wasp', color: 0x9a8acf, glow: 0xe4d4ff, pos: [2, -13],
        title: 'The Nested Spirit',
        story: 'It haunts lists inside lists inside lists.',
        task: 'flatten(items) turns arbitrarily nested lists into one flat list: flatten([1, [2, [3, 4]], 5]) == [1, 2, 3, 4, 5].',
        code: `def flatten(items):
    flat = []
    for x in items:
        if isinstance(x, list):
            flat.append(flatten(x))
        else:
            flat.append(x)
    return flat

print(flatten([1, [2, 3]]))
`,
        tests: [
          T('flatten([1, [2, [3, 4]], 5])', '[1, 2, 3, 4, 5]'),
          T('flatten([])', '[]'),
          T('flatten([[[[7]]]])', '[7]'),
        ],
      },
      {
        id: 'l5m3', name: 'Sorting Specter', kind: 'spider', color: 0x2a2a4a, glow: 0x7a5aff, pos: [-1.5, -22], fog: true,
        title: 'The Hidden Order (print debugging!)',
        story: 'Another fog creature. The tests are hidden: think about what could go wrong.',
        task: 'sort_words(words) sorts by length (shortest first). Words with the same length are sorted alphabetically.',
        code: `def sort_words(words):
    return sorted(words, key=lambda w: len(w))

print(sort_words(["pear", "fig", "apple", "kiwi", "date"]))
`,
        tests: [
          T('sort_words(["pear", "fig", "apple", "kiwi", "date"])', '["fig", "date", "kiwi", "pear", "apple"]', { hidden: true }),
          T('sort_words(["b", "a"])', '["a", "b"]', { hidden: true }),
          T('sort_words([])', '[]', { hidden: true }),
        ],
      },
    ],
    boss: {
      id: 'l5boss', name: 'Root Daemon', kind: 'boss', color: 0x2a1a4a, glow: 0xc040ff, pos: [0, -52], bugs: 5,
      title: 'Boss: The Root Daemon',
      story: 'The final boss. Five functions, five bugs. Find all five.',
      task: 'parse_scores("ana:10,bo:7,cy:x") -> {"ana": 10, "bo": 7} (invalid scores are skipped). top_player(scores) -> name with highest score, None if empty. median(nums). rank(scores) -> names, highest score first. normalize(scores) -> scores scaled so the best is 100, rounded.',
      code: `def parse_scores(text):
    scores = {}
    for part in text.split(","):
        name, value = part.split(":")
        scores[name] = int(value)
    return scores


def top_player(scores):
    return max(scores, key=scores.get)


def median(nums):
    nums = sorted(nums)
    mid = len(nums) // 2
    if len(nums) % 2 == 0:
        return (nums[mid] + nums[mid + 1]) / 2
    return nums[mid]


def rank(scores):
    return sorted(scores, key=scores.get)


def normalize(scores):
    hi = max(scores.values())
    return {n: v // hi * 100 for n, v in scores.items()}
`,
      tests: [
        T("parse_scores('ana:10,bo:7,cy:x')", "{'ana': 10, 'bo': 7}", { group: 0, label: 'parse_scores' }),
        T("parse_scores('a:1')", "{'a': 1}", { group: 0, label: 'parse_scores' }),
        T("top_player({'a': 3, 'b': 9, 'c': 5})", "'b'", { group: 1, label: 'top_player' }),
        T('top_player({})', 'None', { group: 1, label: 'top_player (empty)' }),
        T('median([5, 1, 3])', '3', { group: 2, label: 'median (odd)' }),
        T('median([1, 2, 3, 4])', '2.5', { group: 2, label: 'median (even)' }),
        T("rank({'a': 3, 'b': 9, 'c': 5})", "['b', 'c', 'a']", { group: 3, label: 'rank' }),
        T("normalize({'a': 5, 'b': 10})", "{'a': 50, 'b': 100}", { group: 4, label: 'normalize' }),
        T("normalize({'x': 1, 'y': 3})", "{'x': 33, 'y': 100}", { group: 4, label: 'normalize' }),
      ],
      headNames: ['parse_scores()', 'top_player()', 'median()', 'rank()', 'normalize()'],
    },
    clues: [
      { id: 'l5c1', for: 'l5m1', pos: [4.7, -9], text: 'Every recursion needs ALL its base cases. What happens to fib(1) right now?' },
      { id: 'l5c2', for: 'l5m2', pos: [-4.7, -17], text: 'append adds ONE item (here: a whole list). Which list method adds many items?' },
      { id: 'l5c3', for: 'l5m3', pos: [4.7, -26], text: 'The key can be a tuple: (primary, secondary). Tuples compare element by element.' },
      { id: 'l5c4', for: 'l5boss', pos: [-4.7, -31], text: 'Five bugs: invalid values, empty input, off-by-one index, sort direction, and an integer division that destroys precision.' },
    ],
  },
];

export const LEVELS = [...BASE_LEVELS, ...MORE_LEVELS, ...LATE_LEVELS, ...FINAL_LEVELS];
