// Puzzle bank, tiers 4-5 (exceptions, OOP, generators, decorators, classic algorithms).
import { E, V } from './bank_util.js';

export const BANK3 = [
  E('sdv', 4, ['safe_divide', 'safe_get', 'safe_int'], 'Catch', 'The wrong catch: its trap never triggers.', [
    V('{fn}(a, b) returns a / b, or None if b is zero.', 'Dividing by zero raises ZeroDivisionError, not ValueError.',
`def {fn}(a, b):
    try:
        return a / b
    except ValueError:
        return None
`,
`def {fn}(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        return None
`, [['{fn}(6, 3)', '2'], ['{fn}(1, 0)', 'None'], ['{fn}(0, 5)', '0']]),
    V('{fn}(d, key) returns d[key], or None when the key is missing.', 'A missing key raises KeyError.',
`def {fn}(d, key):
    try:
        return d[key]
    except ValueError:
        return None
`,
`def {fn}(d, key):
    try:
        return d[key]
    except KeyError:
        return None
`, [["{fn}({'a': 1}, 'a')", '1'], ["{fn}({'a': 1}, 'b')", 'None']]),
    V('{fn}(text) returns int(text), or None if text is not a valid integer.', 'int("x") raises ValueError.',
`def {fn}(text):
    try:
        return int(text)
    except KeyError:
        return None
`,
`def {fn}(text):
    try:
        return int(text)
    except ValueError:
        return None
`, [['{fn}("12")', '12'], ['{fn}("x")', 'None']]),
  ]),

  E('toi', 4, ['to_int', 'to_float'], 'Parse', 'It swallows the error but gives nothing back.', [
    V('to_int(text, default=0) converts text to an int, or returns `default` when it is not a valid integer.', 'Inside the except block, return the default.',
`def to_int(text, default=0):
    try:
        return int(text)
    except ValueError:
        pass
`,
`def to_int(text, default=0):
    try:
        return int(text)
    except ValueError:
        return default
`, [['to_int("42")', '42'], ['to_int("x")', '0'], ['to_int("x", -1)', '-1'], ['to_int(" 7 ")', '7']]),
    V('to_float(text, default=0.0) converts text to a float, or returns `default` when it is not valid.', 'Return something from the except block.',
`def to_float(text, default=0.0):
    try:
        return float(text)
    except ValueError:
        pass
`,
`def to_float(text, default=0.0):
    try:
        return float(text)
    except ValueError:
        return default
`, [['to_float("1.5")', '1.5'], ['to_float("x")', '0.0'], ['to_float("x", -1.0)', '-1.0']]),
  ]),

  E('avv', 4, ['average_valid'], 'Mean', 'Fog hides what it divides by.', [
    V('average_valid(values) averages only the values that int() accepts (like "3" or 4). Strings like "x" are ignored. If nothing is valid, return 0.', 'Count how many values were valid and divide by that count (watch for zero).',
`def average_valid(values):
    total = 0
    for v in values:
        try:
            total += int(v)
        except ValueError:
            continue
    return total / len(values)
`,
`def average_valid(values):
    total = 0
    count = 0
    for v in values:
        try:
            total += int(v)
            count += 1
        except ValueError:
            continue
    if count == 0:
        return 0
    return total / count
`, [['average_valid(["2", "x", "4"])', '3'], ['average_valid(["x"])', '0'], ['average_valid([1, 2, 3])', '2']]),
  ], { fog: true }),

  E('val', 4, ['validate_age', 'check_percent'], 'Guard', 'Its guard checks conditions in a confused order.', [
    V('validate_age(age): must be an int from 0 to 150, otherwise raise ValidationError; returns the age.', '"or ... and" mixes precedence: check each bad case with or.',
`class ValidationError(Exception):
    pass


def validate_age(age):
    if not isinstance(age, int) or age < 0 and age > 150:
        raise ValidationError("bad age")
    return age
`,
`class ValidationError(Exception):
    pass


def validate_age(age):
    if not isinstance(age, int) or age < 0 or age > 150:
        raise ValidationError("bad age")
    return age
`, [['validate_age(30)', '30'], ['validate_age(-1)', 'None', { raises: 'ValidationError' }], ['validate_age(200)', 'None', { raises: 'ValidationError' }], ['validate_age("x")', 'None', { raises: 'ValidationError' }]]),
    V('check_percent(x): must be an int or float from 0 to 100 inclusive, otherwise raise ValidationError; returns x.', 'Each bad case should raise; combine them with or.',
`class ValidationError(Exception):
    pass


def check_percent(x):
    if not isinstance(x, (int, float)) or x < 0 and x > 100:
        raise ValidationError("bad percent")
    return x
`,
`class ValidationError(Exception):
    pass


def check_percent(x):
    if not isinstance(x, (int, float)) or x < 0 or x > 100:
        raise ValidationError("bad percent")
    return x
`, [['check_percent(50)', '50'], ['check_percent(-5)', 'None', { raises: 'ValidationError' }], ['check_percent(101)', 'None', { raises: 'ValidationError' }], ['check_percent("a")', 'None', { raises: 'ValidationError' }]]),
  ]),

  E('rty', 4, ['retry'], 'Retry', 'It swallows even the final failure.', [
    V('retry(func, times): call func until it succeeds (at most `times` attempts); if every attempt fails, raise the LAST error.', 'Remember the last exception and raise it after the loop.',
`def retry(func, times):
    for attempt in range(times):
        try:
            return func()
        except Exception:
            pass
`,
`def retry(func, times):
    last = None
    for attempt in range(times):
        try:
            return func()
        except Exception as e:
            last = e
    raise last
`, [['retry(flaky, 5)', "'ok'", { setup: "calls = []\ndef flaky():\n    calls.append(1)\n    if len(calls) < 3:\n        raise RuntimeError('no')\n    return 'ok'" }], ['retry(bad, 2)', 'None', { raises: 'RuntimeError', setup: "def bad():\n    raise RuntimeError('x')" }]]),
  ]),

  E('kv', 4, ['parse_kv'], 'Parse', 'It cannot cope with an extra equals sign.', [
    V('parse_kv("a=1, b=2") returns {"a": "1", "b": "2"}; values may contain "=".', 'split("=", 1) splits only once.',
`def parse_kv(text):
    result = {}
    for pair in text.split(","):
        key, value = pair.split("=")
        result[key.strip()] = value.strip()
    return result
`,
`def parse_kv(text):
    result = {}
    for pair in text.split(","):
        key, value = pair.split("=", 1)
        result[key.strip()] = value.strip()
    return result
`, [['parse_kv("a=1, b=2")', '{"a": "1", "b": "2"}'], ['parse_kv("url=x=y")', '{"url": "x=y"}']]),
  ]),

  E('vec', 4, [''], 'Gear', 'It adds two vectors but only looks at one.', [
    V('Vec(x, y) + Vec(a, b) == Vec(x + a, y + b).', 'Which y values should be added in __add__?',
`class Vec:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __add__(self, other):
        return Vec(self.x + other.x, self.y + self.y)

    def __eq__(self, other):
        return self.x == other.x and self.y == other.y
`,
`class Vec:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __add__(self, other):
        return Vec(self.x + other.x, self.y + other.y)

    def __eq__(self, other):
        return self.x == other.x and self.y == other.y
`, [['Vec(1, 2) + Vec(3, 4) == Vec(4, 6)', 'True'], ['Vec(0, 0) + Vec(5, -2) == Vec(5, -2)', 'True']]),
    V('Vec(x, y) - Vec(a, b) == Vec(x - a, y - b).', 'Check the sign used for y in __sub__.',
`class Vec:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __sub__(self, other):
        return Vec(self.x - other.x, self.y + other.y)

    def __eq__(self, other):
        return self.x == other.x and self.y == other.y
`,
`class Vec:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __sub__(self, other):
        return Vec(self.x - other.x, self.y - other.y)

    def __eq__(self, other):
        return self.x == other.x and self.y == other.y
`, [['Vec(5, 5) - Vec(1, 2) == Vec(4, 3)', 'True'], ['Vec(0, 0) - Vec(1, 1) == Vec(-1, -1)', 'True']]),
  ]),

  E('inh', 4, [''], 'Cog', 'A child that never introduced itself to its parent.', [
    V('Dog extends Animal. Dog("Rex", ["sit", "roll"]).describe() == "Rex barks and knows 2 tricks".', 'Call super().__init__(name) inside Dog.__init__.',
`class Animal:
    def __init__(self, name):
        self.name = name

    def describe(self):
        return self.name + " makes a sound"


class Dog(Animal):
    def __init__(self, name, tricks):
        self.tricks = tricks

    def describe(self):
        return self.name + " barks and knows " + str(len(self.tricks)) + " tricks"
`,
`class Animal:
    def __init__(self, name):
        self.name = name

    def describe(self):
        return self.name + " makes a sound"


class Dog(Animal):
    def __init__(self, name, tricks):
        super().__init__(name)
        self.tricks = tricks

    def describe(self):
        return self.name + " barks and knows " + str(len(self.tricks)) + " tricks"
`, [['Dog("Rex", ["sit", "roll"]).describe()', '"Rex barks and knows 2 tricks"'], ['Animal("Cat").describe()', '"Cat makes a sound"']]),
    V('Square extends Rect. Square(3).area() == 9 and Square(3).width == 3.', 'The child must initialise the parent with BOTH width and height.',
`class Rect:
    def __init__(self, width, height):
        self.width = width
        self.height = height

    def area(self):
        return self.width * self.height


class Square(Rect):
    def __init__(self, side):
        super().__init__(side)
`,
`class Rect:
    def __init__(self, width, height):
        self.width = width
        self.height = height

    def area(self):
        return self.width * self.height


class Square(Rect):
    def __init__(self, side):
        super().__init__(side, side)
`, [['Square(3).area()', '9'], ['Square(4).width', '4']]),
  ]),

  E('shr', 4, [''], 'Spring', 'Every team shares one roster.', [
    V('Each Team has its OWN list of members. add(who) returns the new member count.', 'A list in the class body is shared by all instances. Create it in __init__.',
`class Team:
    members = []

    def __init__(self, name):
        self.name = name

    def add(self, who):
        self.members.append(who)
        return len(self.members)
`,
`class Team:
    def __init__(self, name):
        self.name = name
        self.members = []

    def add(self, who):
        self.members.append(who)
        return len(self.members)
`, [["(a.members, b.members)", "(['x'], ['y'])", { setup: "a = Team('a')\nb = Team('b')\na.add('x')\nb.add('y')" }], ["[Team('p').add('i'), Team('q').add('j')]", '[1, 1]']]),
  ]),

  E('crt', 4, [''], 'Overseer', 'A shopping cart built from loose gears.', [
    V('Cart.total() returns the sum of price * qty over all items.', 'Multiply price by qty.',
`class Item:
    def __init__(self, name, price, qty=1):
        self.name = name
        self.price = price
        self.qty = qty


class Cart:
    def __init__(self):
        self.items = []

    def add(self, item):
        self.items.append(item)

    def total(self):
        return sum(i.price for i in self.items)
`,
`class Item:
    def __init__(self, name, price, qty=1):
        self.name = name
        self.price = price
        self.qty = qty


class Cart:
    def __init__(self):
        self.items = []

    def add(self, item):
        self.items.append(item)

    def total(self):
        return sum(i.price * i.qty for i in self.items)
`, [['c.total()', '11', { setup: "c = Cart()\nc.add(Item('pen', 2, 3))\nc.add(Item('ink', 5))" }], ['Cart().total()', '0']]),
    V('Cart.remove(name) drops the items with that name and keeps the rest.', 'Keep the items whose name is NOT the removed one.',
`class Item:
    def __init__(self, name, price, qty=1):
        self.name = name
        self.price = price
        self.qty = qty


class Cart:
    def __init__(self):
        self.items = []

    def add(self, item):
        self.items.append(item)

    def remove(self, name):
        self.items = [i for i in self.items if i.name == name]
`,
`class Item:
    def __init__(self, name, price, qty=1):
        self.name = name
        self.price = price
        self.qty = qty


class Cart:
    def __init__(self):
        self.items = []

    def add(self, item):
        self.items.append(item)

    def remove(self, name):
        self.items = [i for i in self.items if i.name != name]
`, [["[i.name for i in c.items]", "['ink']", { setup: "c = Cart()\nc.add(Item('pen', 2))\nc.add(Item('ink', 5))\nc.remove('pen')" }]]),
  ]),

  E('cdn', 5, ['countdown'], 'Eel', 'It launches at zero as well.', [
    V('countdown(n) is a generator yielding n, n-1, ..., 1.', 'Which comparison stops before 0?',
`def countdown(n):
    while n >= 0:
        yield n
        n -= 1
`,
`def countdown(n):
    while n > 0:
        yield n
        n -= 1
`, [['list(countdown(3))', '[3, 2, 1]'], ['list(countdown(0))', '[]'], ['list(countdown(1))', '[1]']]),
  ]),

  E('rtl', 5, ['running_total'], 'Lurker', 'Fog hides when it adds.', [
    V('running_total(nums) is a generator of cumulative sums: [1, 2, 3] gives 1, 3, 6.', 'Update the total first, then yield it.',
`def running_total(nums):
    total = 0
    for n in nums:
        yield total
        total += n
`,
`def running_total(nums):
    total = 0
    for n in nums:
        total += n
        yield total
`, [['list(running_total([1, 2, 3]))', '[1, 3, 6]'], ['list(running_total([]))', '[]'], ['list(running_total([5]))', '[5]']]),
  ], { fog: true }),

  E('rpt', 5, ['repeat'], 'Imp', 'It repeats you, then keeps only the last echo.', [
    V('@repeat(n) makes a function run n times and return a LIST of all n results.', 'Collect each result in a list inside wrapper and return the list.',
`def repeat(n):
    def decorator(fn):
        def wrapper(*args, **kwargs):
            for _ in range(n):
                result = fn(*args, **kwargs)
            return result
        return wrapper
    return decorator
`,
`def repeat(n):
    def decorator(fn):
        def wrapper(*args, **kwargs):
            results = []
            for _ in range(n):
                results.append(fn(*args, **kwargs))
            return results
        return wrapper
    return decorator
`, [['hi(4)', '[8, 8, 8]', { setup: '@repeat(3)\ndef hi(x):\n    return x * 2' }], ['(f(), len(calls))', '([None, None], 2)', { setup: 'calls = []\n@repeat(2)\ndef f():\n    calls.append(1)' }]]),
  ]),

  E('cmp', 5, ['compose'], 'Leviathan', 'It runs its functions in the wrong order.', [
    V('compose(f, g)(x) == f(g(x)).', 'f(g(x)) means g runs first.',
`def compose(f, g):
    return lambda x: g(f(x))
`,
`def compose(f, g):
    return lambda x: f(g(x))
`, [['compose(lambda x: x + 1, lambda x: x * 2)(5)', '11'], ['compose(str, abs)(-3)', "'3'"]]),
  ]),

  E('mem', 5, ['memoize'], 'Leviathan', 'It never remembers anything.', [
    V('memoize(fn) caches results so fn runs only once per argument.', 'Store the result in the cache before returning it.',
`def memoize(fn):
    cache = {}

    def wrapper(n):
        if n in cache:
            return cache[n]
        return fn(n)

    return wrapper
`,
`def memoize(fn):
    cache = {}

    def wrapper(n):
        if n not in cache:
            cache[n] = fn(n)
        return cache[n]

    return wrapper
`, [['(m(3), len(calls))', '(9, 2)', { setup: 'calls = []\ndef sq(n):\n    calls.append(n)\n    return n * n\nm = memoize(sq)\nm(3)\nm(3)\nm(4)' }]]),
  ]),

  E('grp', 5, ['group_by'], 'Leviathan', 'It keeps only the newest of each kind.', [
    V('group_by(items, key) returns {key(item): [items...]} keeping ALL items.', 'Use setdefault(...).append for groups.',
`def group_by(items, key):
    groups = {}
    for item in items:
        groups[key(item)] = [item]
    return groups
`,
`def group_by(items, key):
    groups = {}
    for item in items:
        groups.setdefault(key(item), []).append(item)
    return groups
`, [['group_by(["apple", "avocado", "bean"], lambda s: s[0])', '{"a": ["apple", "avocado"], "b": ["bean"]}']]),
  ]),

  E('twh', 5, ['take_while'], 'Leviathan', 'It cannot stop when it should.', [
    V('take_while(pred, items) returns items until the FIRST one that fails pred.', 'Add a break when the predicate fails.',
`def take_while(pred, items):
    out = []
    for x in items:
        if pred(x):
            out.append(x)
    return out
`,
`def take_while(pred, items):
    out = []
    for x in items:
        if not pred(x):
            break
        out.append(x)
    return out
`, [['take_while(lambda x: x < 3, [1, 2, 5, 1])', '[1, 2]'], ['take_while(lambda x: x > 0, [])', '[]']]),
  ]),

  E('bs', 5, ['bsearch'], 'Basilisk', 'It stops one step early.', [
    V('bsearch(items, target) binary-searches a SORTED list and returns the index, or -1.', 'A one-element range has lo == hi and still needs checking.',
`def bsearch(items, target):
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
`,
`def bsearch(items, target):
    lo, hi = 0, len(items) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if items[mid] == target:
            return mid
        if items[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
`, [['bsearch([1, 3, 5, 7, 9], 9)', '4'], ['bsearch([1], 1)', '0'], ['bsearch([1, 3], 4)', '-1'], ['bsearch([], 1)', '-1']]),
  ]),

  E('ana', 5, ['is_anagram'], 'Hydra', 'It only recognises perfectly aligned anagrams.', [
    V('is_anagram(a, b) ignores case and spaces: "Listen"/"Silent" and "dormitory"/"dirty room" are anagrams.', 'Normalise both strings first: lowercase, then remove spaces.',
`def is_anagram(a, b):
    return sorted(a) == sorted(b)
`,
`def is_anagram(a, b):
    a = a.lower().replace(" ", "")
    b = b.lower().replace(" ", "")
    return sorted(a) == sorted(b)
`, [['is_anagram("Listen", "Silent")', 'True'], ['is_anagram("dormitory", "dirty room")', 'True'], ['is_anagram("abc", "abd")', 'False']]),
  ]),

  E('rom', 5, ['to_roman'], 'Reaper', 'Fog hides the clever numerals.', [
    V('to_roman(n) converts 1..3999 to Roman numerals: 4 -> "IV", 9 -> "IX", 58 -> "LVIII", 1994 -> "MCMXCIV".', 'Add the subtractive pairs (900, 400, 90, 40, 9, 4) in descending order.',
`def to_roman(n):
    pairs = [(1000, "M"), (500, "D"), (100, "C"), (50, "L"), (10, "X"), (5, "V"), (1, "I")]
    out = ""
    for value, symbol in pairs:
        while n >= value:
            out += symbol
            n -= value
    return out
`,
`def to_roman(n):
    pairs = [(1000, "M"), (900, "CM"), (500, "D"), (400, "CD"), (100, "C"), (90, "XC"),
             (50, "L"), (40, "XL"), (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")]
    out = ""
    for value, symbol in pairs:
        while n >= value:
            out += symbol
            n -= value
    return out
`, [['to_roman(4)', '"IV"'], ['to_roman(9)', '"IX"'], ['to_roman(58)', '"LVIII"'], ['to_roman(1994)', '"MCMXCIV"']]),
  ], { fog: true }),

  E('prm', 5, ['is_prime'], 'Core', 'It misses the square root itself.', [
    V('is_prime(n) is True for primes. (n < 2 is not prime.)', 'range(2, int(n ** 0.5)) stops before the square root. Add 1. Handle n < 2.',
`def is_prime(n):
    for i in range(2, int(n ** 0.5)):
        if n % i == 0:
            return False
    return True
`,
`def is_prime(n):
    if n < 2:
        return False
    for i in range(2, int(n ** 0.5) + 1):
        if n % i == 0:
            return False
    return True
`, [['is_prime(7)', 'True'], ['is_prime(9)', 'False'], ['is_prime(25)', 'False']]),
  ]),

  E('fzz', 5, ['fizzbuzz'], 'Core', 'It checks the small cases first.', [
    V('fizzbuzz(n) returns strings for 1..n: multiples of 3 "Fizz", of 5 "Buzz", of 15 "FizzBuzz".', 'Check 15 first.',
`def fizzbuzz(n):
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
`,
`def fizzbuzz(n):
    out = []
    for i in range(1, n + 1):
        if i % 15 == 0:
            out.append("FizzBuzz")
        elif i % 3 == 0:
            out.append("Fizz")
        elif i % 5 == 0:
            out.append("Buzz")
        else:
            out.append(str(i))
    return out
`, [['fizzbuzz(5)', "['1', '2', 'Fizz', '4', 'Buzz']"], ['fizzbuzz(15)[-1]', "'FizzBuzz'"]]),
  ]),

  E('gcd', 5, ['gcd'], 'Core', 'It returns the leftover instead of the answer.', [
    V('gcd(a, b) returns the greatest common divisor.', 'After the loop the answer is in a.',
`def gcd(a, b):
    while b:
        a, b = b, a % b
    return b
`,
`def gcd(a, b):
    while b:
        a, b = b, a % b
    return a
`, [['gcd(12, 18)', '6'], ['gcd(7, 3)', '1']]),
  ]),

  E('twd', 5, ['top_words'], 'Core', 'It ranks the rare words first.', [
    V('top_words(text, k) returns the k most common words (lowercase); ties are sorted alphabetically.', 'Sort by (-count, word).',
`def top_words(text, k):
    counts = {}
    for w in text.lower().split():
        counts[w] = counts.get(w, 0) + 1
    ranked = sorted(counts, key=lambda w: counts[w])
    return ranked[:k]
`,
`def top_words(text, k):
    counts = {}
    for w in text.lower().split():
        counts[w] = counts.get(w, 0) + 1
    ranked = sorted(counts, key=lambda w: (-counts[w], w))
    return ranked[:k]
`, [['top_words("b a b c a b", 2)', "['b', 'a']"], ['top_words("c b a", 3)', "['a', 'b', 'c']"]]),
  ]),

  E('bal', 5, ['balanced'], 'Core', 'It counts brackets but ignores their order.', [
    V('balanced(s): are the parentheses balanced AND properly ordered?', 'Closing before opening is invalid: depth must never go below 0.',
`def balanced(s):
    depth = 0
    for ch in s:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
    return depth == 0
`,
`def balanced(s):
    depth = 0
    for ch in s:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
            if depth < 0:
                return False
    return depth == 0
`, [['balanced("(())")', 'True'], ['balanced(")(")', 'False'], ['balanced("(()")', 'False']]),
  ]),

  E('med', 5, ['median'], 'Core', 'It picks the wrong middle.', [
    V('median(nums) returns the median (even length: the mean of the two middle values).', 'For even lengths use indexes mid - 1 and mid.',
`def median(nums):
    nums = sorted(nums)
    mid = len(nums) // 2
    if len(nums) % 2 == 0:
        return (nums[mid] + nums[mid + 1]) / 2
    return nums[mid]
`,
`def median(nums):
    nums = sorted(nums)
    mid = len(nums) // 2
    if len(nums) % 2 == 0:
        return (nums[mid - 1] + nums[mid]) / 2
    return nums[mid]
`, [['median([5, 1, 3])', '3'], ['median([1, 2, 3, 4])', '2.5']]),
  ]),

  E('nrm', 5, ['normalize'], 'Core', 'Integer division destroys its precision.', [
    V('normalize(scores) scales so the best is 100 (rounded): {"a": 5, "b": 10} -> {"a": 50, "b": 100}.', 'Multiply first, then divide precisely, then round.',
`def normalize(scores):
    hi = max(scores.values())
    return {n: v // hi * 100 for n, v in scores.items()}
`,
`def normalize(scores):
    hi = max(scores.values())
    return {n: round(v * 100 / hi) for n, v in scores.items()}
`, [["normalize({'a': 5, 'b': 10})", "{'a': 50, 'b': 100}"], ["normalize({'x': 1, 'y': 3})", "{'x': 33, 'y': 100}"]]),
  ]),

  E('tpp', 5, ['top_player'], 'Core', 'It panics when nobody played.', [
    V('top_player(scores) returns the name with the highest score, or None if the dict is empty.', 'Handle the empty dict before calling max().',
`def top_player(scores):
    return max(scores, key=scores.get)
`,
`def top_player(scores):
    if not scores:
        return None
    return max(scores, key=scores.get)
`, [["top_player({'a': 3, 'b': 9, 'c': 5})", "'b'"], ['top_player({})', 'None']]),
  ]),
];