// Puzzle bank, tiers 3-4 (ciphers, parsing, classes, recursion, slicing, exceptions).
import { E, V } from './bank_util.js';

export const BANK2 = [
  E('csr', 3, ['caesar', 'shift_text'], 'Cipher', 'A rusty cipher lock on its shell.', [
    V('{fn}(text, shift) shifts every letter by `shift` (wrapping around), keeps the case and leaves other characters alone.', 'ord("a") is the base for lowercase, ord("A") for uppercase.',
`def {fn}(text, shift):
    out = ""
    for ch in text:
        if ch.isalpha():
            out += chr((ord(ch) - ord("a") + shift) % 26 + ord("a"))
        else:
            out += ch
    return out
`,
`def {fn}(text, shift):
    out = ""
    for ch in text:
        if ch.isalpha():
            base = ord("A") if ch.isupper() else ord("a")
            out += chr((ord(ch) - base + shift) % 26 + base)
        else:
            out += ch
    return out
`, [['{fn}("abc", 3)', '"def"'], ['{fn}("xyz", 3)', '"abc"'], ['{fn}("Hello, World!", 13)', '"Uryyb, Jbeyq!"'], ['{fn}("Khoor", -3)', '"Hello"']]),
    V('{fn}(text, shift) DECODES text that was shifted forward by `shift` (keep the case).', 'Decoding means shifting BACKWARDS.',
`def {fn}(text, shift):
    out = []
    for ch in text:
        if ch.isalpha():
            base = ord("A") if ch.isupper() else ord("a")
            out.append(chr((ord(ch) - base + shift) % 26 + base))
        else:
            out.append(ch)
    return "".join(out)
`,
`def {fn}(text, shift):
    out = []
    for ch in text:
        if ch.isalpha():
            base = ord("A") if ch.isupper() else ord("a")
            out.append(chr((ord(ch) - base - shift) % 26 + base))
        else:
            out.append(ch)
    return "".join(out)
`, [['{fn}("Khoor", 3)', '"Hello"'], ['{fn}("d", 1)', '"c"']]),
  ]),

  E('cfg', 3, ['parse_config', 'read_settings'], 'Parser', 'It bites into config strings and chokes on the tail.', [
    V('{fn}("hp=10;mana=5;name=orc") returns {"hp": 10, "mana": 5, "name": "orc"}. Digits become ints, empty pieces are ignored.', 'Skip empty pairs and convert digit-only values with int().',
`def {fn}(line):
    config = {}
    for pair in line.split(";"):
        key, value = pair.split("=")
        config[key] = value
    return config
`,
`def {fn}(line):
    config = {}
    for pair in line.split(";"):
        if not pair:
            continue
        key, value = pair.split("=")
        config[key] = int(value) if value.isdigit() else value
    return config
`, [['{fn}("hp=10;mana=5")', '{"hp": 10, "mana": 5}'], ['{fn}("name=orc;hp=7;")', '{"name": "orc", "hp": 7}'], ['{fn}("")', '{}']]),
    V('{fn}("hp:10,mana:5,") returns {"hp": 10, "mana": 5}. Digits become ints, empty pieces are ignored.', 'Skip empty pairs and convert digit-only values with int().',
`def {fn}(line):
    config = {}
    for pair in line.split(","):
        key, value = pair.split(":")
        config[key] = value
    return config
`,
`def {fn}(line):
    config = {}
    for pair in line.split(","):
        if not pair:
            continue
        key, value = pair.split(":")
        config[key] = int(value) if value.isdigit() else value
    return config
`, [['{fn}("hp:10,mana:5")', '{"hp": 10, "mana": 5}'], ['{fn}("name:orc,hp:7,")', '{"name": "orc", "hp": 7}'], ['{fn}("")', '{}']]),
  ]),

  E('bin', 3, ['to_binary', 'to_text_base'], 'Base', 'Fog hides what it does with zero.', [
    V('{fn}(n) returns the binary representation of a non-negative integer as a string: 5 -> "101".', 'What does the while loop do when n is 0?',
`def {fn}(n):
    bits = ""
    while n > 0:
        bits = str(n % 2) + bits
        n //= 2
    return bits
`,
`def {fn}(n):
    if n == 0:
        return "0"
    bits = ""
    while n > 0:
        bits = str(n % 2) + bits
        n //= 2
    return bits
`, [['{fn}(5)', '"101"'], ['{fn}(8)', '"1000"'], ['{fn}(1)', '"1"'], ['{fn}(0)', '"0"']]),
    V('{fn}(n) returns the octal representation of a non-negative integer as a string: 8 -> "10".', 'What does the while loop do when n is 0?',
`def {fn}(n):
    digits = ""
    while n > 0:
        digits = str(n % 8) + digits
        n //= 8
    return digits
`,
`def {fn}(n):
    if n == 0:
        return "0"
    digits = ""
    while n > 0:
        digits = str(n % 8) + digits
        n //= 8
    return digits
`, [['{fn}(8)', '"10"'], ['{fn}(64)', '"100"'], ['{fn}(7)', '"7"'], ['{fn}(0)', '"0"']]),
  ], { fog: true }),

  E('stk', 3, [''], 'Stack', 'Its pile of plates hands out the wrong one first.', [
    V('Stack: push(x), pop() returns the TOP (last pushed), peek(), size().', 'Which end of a list does pop() with no argument remove from?',
`class Stack:
    def __init__(self):
        self.items = []

    def push(self, x):
        self.items.append(x)

    def pop(self):
        return self.items.pop(0)

    def peek(self):
        return self.items[-1]

    def size(self):
        return len(self.items)
`,
`class Stack:
    def __init__(self):
        self.items = []

    def push(self, x):
        self.items.append(x)

    def pop(self):
        return self.items.pop()

    def peek(self):
        return self.items[-1]

    def size(self):
        return len(self.items)
`, [['s.pop()', '2', { setup: 's = Stack()\ns.push(1)\ns.push(2)' }], ['(s.size(), s.peek())', '(3, 3)', { setup: 's = Stack()\ns.push(1)\ns.push(2)\ns.push(3)' }]]),
    V('Queue: enqueue(x), dequeue() returns the OLDEST item (first in, first out), size().', 'A queue serves the FIRST item that arrived.',
`class Queue:
    def __init__(self):
        self.items = []

    def enqueue(self, x):
        self.items.append(x)

    def dequeue(self):
        return self.items.pop()

    def size(self):
        return len(self.items)
`,
`class Queue:
    def __init__(self):
        self.items = []

    def enqueue(self, x):
        self.items.append(x)

    def dequeue(self):
        return self.items.pop(0)

    def size(self):
        return len(self.items)
`, [['q.dequeue()', '1', { setup: 'q = Queue()\nq.enqueue(1)\nq.enqueue(2)\nq.enqueue(3)' }], ['(q.dequeue(), q.size())', '(1, 2)', { setup: 'q = Queue()\nq.enqueue(1)\nq.enqueue(2)\nq.enqueue(3)' }]]),
    V('Counter: increment() adds 1 to `value` (starting at 0).', 'Instance state needs "self." in front.',
`class Counter:
    def __init__(self):
        value = 0

    def increment(self):
        self.value += 1
`,
`class Counter:
    def __init__(self):
        self.value = 0

    def increment(self):
        self.value += 1
`, [['c.value', '2', { setup: 'c = Counter()\nc.increment()\nc.increment()' }], ['Counter().value', '0']]),
  ]),

  E('rl', 3, [''], 'Limit', 'It lets exactly one call too many through.', [
    V('RateLimiter(limit).allow() returns True for the first `limit` calls, then False.', 'calls starts at 0. With limit 3, which values may still pass?',
`class RateLimiter:
    def __init__(self, limit):
        self.limit = limit
        self.calls = 0

    def allow(self):
        if self.calls > self.limit:
            return False
        self.calls += 1
        return True
`,
`class RateLimiter:
    def __init__(self, limit):
        self.limit = limit
        self.calls = 0

    def allow(self):
        if self.calls >= self.limit:
            return False
        self.calls += 1
        return True
`, [['[r.allow() for _ in range(5)]', '[True, True, True, False, False]', { setup: 'r = RateLimiter(3)' }], ['[r.allow() for _ in range(2)]', '[False, False]', { setup: 'r = RateLimiter(0)' }]]),
    V('Budget(total).spend(x) returns True and subtracts x if enough money is left (spending exactly everything is allowed), else False.', 'Is spending exactly what you have allowed?',
`class Budget:
    def __init__(self, total):
        self.left = total

    def spend(self, x):
        if self.left - x > 0:
            self.left -= x
            return True
        return False
`,
`class Budget:
    def __init__(self, total):
        self.left = total

    def spend(self, x):
        if self.left - x >= 0:
            self.left -= x
            return True
        return False
`, [['b.spend(10)', 'True', { setup: 'b = Budget(10)' }], ['[b.spend(4), b.spend(7), b.left]', '[True, False, 6]', { setup: 'b = Budget(10)' }]]),
  ]),

  E('api', 3, ['adult_names', 'voters'], 'API', 'It called the API but reads the wrong things.', [
    V('{fn}() returns the names of users aged 18 OR OLDER from the JSON RESPONSE, in order.', 'Print the parsed payload and look at its shape: the users are nested one level deeper.',
`import json

RESPONSE = '{"status": "ok", "data": {"users": [{"name": "Ana", "age": 31}, {"name": "Bo", "age": 17}, {"name": "Cy", "age": 45}, {"name": "Di", "age": 18}]}}'


def {fn}():
    payload = json.loads(RESPONSE)
    users = payload["users"]
    return [u["name"] for u in users if u["age"] >= 18]
`,
`import json

RESPONSE = '{"status": "ok", "data": {"users": [{"name": "Ana", "age": 31}, {"name": "Bo", "age": 17}, {"name": "Cy", "age": 45}, {"name": "Di", "age": 18}]}}'


def {fn}():
    payload = json.loads(RESPONSE)
    users = payload["data"]["users"]
    return [u["name"] for u in users if u["age"] >= 18]
`, [['{fn}()', '["Ana", "Cy", "Di"]']]),
    V('{fn}() returns the names of users aged 21 OR OLDER from the JSON RESPONSE, in order.', 'Does 21 count? Check the comparison operator.',
`import json

RESPONSE = '{"results": [{"name": "Ed", "age": 20}, {"name": "Flo", "age": 21}, {"name": "Gus", "age": 40}]}'


def {fn}():
    users = json.loads(RESPONSE)["results"]
    return [u["name"] for u in users if u["age"] > 21]
`,
`import json

RESPONSE = '{"results": [{"name": "Ed", "age": 20}, {"name": "Flo", "age": 21}, {"name": "Gus", "age": 40}]}'


def {fn}():
    users = json.loads(RESPONSE)["results"]
    return [u["name"] for u in users if u["age"] >= 21]
`, [['{fn}()', '["Flo", "Gus"]']]),
  ]),

  E('fib', 3, ['fib'], 'Wyrm', 'It calls itself until the stack collapses.', [
    V('fib(n) returns the n-th Fibonacci number: fib(0)=0, fib(1)=1, fib(10)=55.', 'Every recursion needs ALL its base cases. What happens to fib(1)?',
`def fib(n):
    if n == 0:
        return 0
    return fib(n - 1) + fib(n - 2)
`,
`def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)
`, [['fib(0)', '0'], ['fib(1)', '1'], ['fib(10)', '55'], ['[fib(i) for i in range(8)]', '[0, 1, 1, 2, 3, 5, 8, 13]']]),
  ]),

  E('fac', 3, ['factorial'], 'Wyrm', 'It never learned where to stop.', [
    V('factorial(n) returns n! (factorial(0) is 1).', 'Which n values stop the recursion?',
`def factorial(n):
    if n == 1:
        return 1
    return n * factorial(n - 1)
`,
`def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)
`, [['factorial(5)', '120'], ['factorial(1)', '1'], ['factorial(0)', '1']]),
  ]),

  E('pow', 3, ['power'], 'Wyrm', 'It multiplies forever.', [
    V('power(b, e) returns b to the power e using recursion (e >= 0, power(b, 0) is 1).', 'What happens when e reaches 0?',
`def power(b, e):
    if e == 1:
        return b
    return b * power(b, e - 1)
`,
`def power(b, e):
    if e == 0:
        return 1
    return b * power(b, e - 1)
`, [['power(2, 10)', '1024'], ['power(5, 0)', '1'], ['power(3, 1)', '3']]),
  ]),

  E('flat', 3, ['flatten', 'unnest'], 'Ghost', 'It haunts lists inside lists.', [
    V('{fn}(items) turns arbitrarily nested lists into one flat list.', 'append adds ONE item (a whole list). Which method adds many?',
`def {fn}(items):
    flat = []
    for x in items:
        if isinstance(x, list):
            flat.append({fn}(x))
        else:
            flat.append(x)
    return flat
`,
`def {fn}(items):
    flat = []
    for x in items:
        if isinstance(x, list):
            flat.extend({fn}(x))
        else:
            flat.append(x)
    return flat
`, [['{fn}([1, [2, [3, 4]], 5])', '[1, 2, 3, 4, 5]'], ['{fn}([])', '[]'], ['{fn}([[[[7]]]])', '[7]']]),
    V('{fn}(items) counts all non-list items in arbitrarily nested lists.', 'The list branch should recurse.',
`def {fn}(items):
    total = 0
    for x in items:
        if isinstance(x, list):
            total += 1
        else:
            total += 1
    return total
`,
`def {fn}(items):
    total = 0
    for x in items:
        if isinstance(x, list):
            total += {fn}(x)
        else:
            total += 1
    return total
`, [['{fn}([1, [2, [3, 4]], 5])', '5'], ['{fn}([])', '0'], ['{fn}([[[7]]])', '1']]),
  ]),

  E('srt', 3, ['sort_words', 'order_names'], 'Sorting', 'Fog hides the ties.', [
    V('{fn}(words) sorts by length (shortest first); words with the same length are sorted alphabetically.', 'The key can be a tuple: (primary, secondary).',
`def {fn}(words):
    return sorted(words, key=lambda w: len(w))
`,
`def {fn}(words):
    return sorted(words, key=lambda w: (len(w), w))
`, [['{fn}(["pear", "fig", "apple", "kiwi", "date"])', '["fig", "date", "kiwi", "pear", "apple"]'], ['{fn}(["b", "a"])', '["a", "b"]'], ['{fn}([])', '[]']]),
    V('{fn}(words) sorts by length (LONGEST first); words with the same length are sorted alphabetically.', 'reverse=True also reverses the alphabetical part. Use a negative length instead.',
`def {fn}(words):
    return sorted(words, key=lambda w: (len(w), w), reverse=True)
`,
`def {fn}(words):
    return sorted(words, key=lambda w: (-len(w), w))
`, [['{fn}(["pear", "fig", "apple", "kiwi", "date"])', '["apple", "date", "kiwi", "pear", "fig"]'], ['{fn}(["b", "a"])', '["a", "b"]'], ['{fn}([])', '[]']]),
  ], { fog: true }),

  E('lst', 4, ['last_n', 'drop_last'], 'Slice', 'It slices more than you asked.', [
    V('last_n(items, n) returns the last n items. n <= 0 gives []. If n is larger than the list, return the whole list.', 'items[-0:] is the whole list. Handle n <= 0 separately.',
`def last_n(items, n):
    return items[-n:]
`,
`def last_n(items, n):
    if n <= 0:
        return []
    return items[-n:]
`, [['last_n([1, 2, 3, 4], 2)', '[3, 4]'], ['last_n([1, 2, 3], 0)', '[]'], ['last_n([1, 2], 5)', '[1, 2]']]),
    V('drop_last(items, n) returns the items without the last n (n = 0 returns everything; n larger than the list returns []).', 'items[:-0] is empty! Handle n == 0 and use max(0, ...).',
`def drop_last(items, n):
    return items[:-n]
`,
`def drop_last(items, n):
    return items[:max(0, len(items) - n)]
`, [['drop_last([1, 2, 3, 4], 1)', '[1, 2, 3]'], ['drop_last([1, 2, 3], 0)', '[1, 2, 3]'], ['drop_last([1, 2], 5)', '[]']]),
  ], { boss: true }),

  E('chk', 4, ['chunk', 'windows'], 'Slice', 'It loses the last piece.', [
    V('chunk(items, size) splits a list into lists of at most `size` items: chunk([1,2,3,4,5], 2) == [[1,2],[3,4],[5]].', 'range(0, len(items) - size, size) stops too early.',
`def chunk(items, size):
    out = []
    for i in range(0, len(items) - size, size):
        out.append(items[i:i + size])
    return out
`,
`def chunk(items, size):
    out = []
    for i in range(0, len(items), size):
        out.append(items[i:i + size])
    return out
`, [['chunk([1, 2, 3, 4, 5], 2)', '[[1, 2], [3, 4], [5]]'], ['chunk([1, 2, 3, 4], 2)', '[[1, 2], [3, 4]]'], ['chunk([], 3)', '[]']]),
    V('windows(items, k) returns every run of k neighbours: windows([1,2,3,4], 2) == [[1,2],[2,3],[3,4]].', 'How many windows of size k fit in a list of n items?',
`def windows(items, k):
    return [items[i:i + k] for i in range(len(items) - k)]
`,
`def windows(items, k):
    return [items[i:i + k] for i in range(len(items) - k + 1)]
`, [['windows([1, 2, 3, 4], 2)', '[[1, 2], [2, 3], [3, 4]]'], ['windows([1, 2], 2)', '[[1, 2]]'], ['windows([1], 2)', '[]']]),
  ]),

  E('uni', 4, ['unique', 'common_items'], 'Order', 'It scrambles whatever order it was given.', [
    V('unique(items) removes duplicates but KEEPS the order of first appearance: unique([3,1,3,2,1]) == [3,1,2].', 'A set has no order. Keep a "seen" set and append only new items.',
`def unique(items):
    return list(set(items))
`,
`def unique(items):
    seen = set()
    out = []
    for x in items:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out
`, [['unique([3, 1, 3, 2, 1])', '[3, 1, 2]'], ['unique(["b", "a", "b"])', '["b", "a"]'], ['unique([])', '[]']]),
    V('common_items(a, b) returns the items of a that are also in b, in the order they appear in a.', 'Sets forget order. Walk through a and test membership in b.',
`def common_items(a, b):
    return list(set(a) & set(b))
`,
`def common_items(a, b):
    return [x for x in a if x in b]
`, [['common_items([3, 1, 2], [2, 3, 9])', '[3, 2]'], ['common_items([1], [2])', '[]'], ['common_items(["z", "a"], ["a", "z"])', '["z", "a"]']]),
  ], { fog: true }),

  E('rot', 4, ['rotate'], 'Matrix', 'It spins lists, but only a little.', [
    V('rotate(items, k) rotates the list left by k (k may exceed the length; an empty list stays empty).', 'Use k % len(items) and guard the empty list.',
`def rotate(items, k):
    return items[k:] + items[:k]
`,
`def rotate(items, k):
    if not items:
        return []
    k = k % len(items)
    return items[k:] + items[:k]
`, [['rotate([1, 2, 3, 4], 1)', '[2, 3, 4, 1]'], ['rotate([1, 2, 3], 5)', '[3, 1, 2]'], ['rotate([], 3)', '[]']]),
  ]),

  E('trn', 4, ['transpose'], 'Matrix', 'It swaps rows and columns, and trips on non-square.', [
    V('transpose(m) swaps rows and columns (works for non-square matrices).', 'Swap the two range() bounds.',
`def transpose(m):
    return [[m[r][c] for r in range(len(m[0]))] for c in range(len(m))]
`,
`def transpose(m):
    return [[m[r][c] for r in range(len(m))] for c in range(len(m[0]))]
`, [['transpose([[1, 2, 3], [4, 5, 6]])', '[[1, 4], [2, 5], [3, 6]]'], ['transpose([[1, 2], [3, 4]])', '[[1, 3], [2, 4]]']]),
  ]),

  E('dia', 4, ['diagonal'], 'Matrix', 'It skips the first corner.', [
    V('diagonal(m) sums the main diagonal.', 'The diagonal starts at index 0.',
`def diagonal(m):
    return sum(m[i][i] for i in range(1, len(m)))
`,
`def diagonal(m):
    return sum(m[i][i] for i in range(len(m)))
`, [['diagonal([[1, 2], [3, 4]])', '5'], ['diagonal([[7]])', '7']]),
  ]),

  E('msr', 4, ['merge_sorted'], 'Merge', 'It forgets the leftovers.', [
    V('merge_sorted(a, b) merges two sorted lists into one sorted list.', 'After the loop, append what is left of a and b.',
`def merge_sorted(a, b):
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
`def merge_sorted(a, b):
    i = j = 0
    out = []
    while i < len(a) and j < len(b):
        if a[i] <= b[j]:
            out.append(a[i])
            i += 1
        else:
            out.append(b[j])
            j += 1
    return out + a[i:] + b[j:]
`, [['merge_sorted([1, 4], [2, 3, 9])', '[1, 2, 3, 4, 9]'], ['merge_sorted([], [1])', '[1]']]),
  ]),
];