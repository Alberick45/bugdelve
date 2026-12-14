export const SOLUTIONS_B = {
  l6m1: `def last_n(items, n):
    if n <= 0:
        return []
    return items[-n:]
`,
  l6m2: `def chunk(items, size):
    out = []
    for i in range(0, len(items), size):
        out.append(items[i:i + size])
    return out
`,
  l6m3: `def unique(items):
    seen = set()
    out = []
    for x in items:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out
`,
  l6boss: `def transpose(m):
    return [[m[r][c] for r in range(len(m))] for c in range(len(m[0]))]


def diagonal(m):
    return sum(m[i][i] for i in range(len(m)))


def rotate(items, k):
    if not items:
        return []
    k = k % len(items)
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
    return out + a[i:] + b[j:]
`,
  l7m1: `def safe_divide(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        return None
`,
  l7m2: `def to_int(text, default=0):
    try:
        return int(text)
    except ValueError:
        return default
`,
  l7m3: `def average_valid(values):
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
`,
  l7boss: `class ValidationError(Exception):
    pass


def validate_age(age):
    if not isinstance(age, int) or age < 0 or age > 150:
        raise ValidationError("bad age")
    return age


def retry(func, times):
    last = None
    for attempt in range(times):
        try:
            return func()
        except Exception as e:
            last = e
    raise last


def parse_kv(text):
    result = {}
    for pair in text.split(","):
        key, value = pair.split("=", 1)
        result[key.strip()] = value.strip()
    return result
`,
  l8m1: `class Vec:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __add__(self, other):
        return Vec(self.x + other.x, self.y + other.y)

    def __eq__(self, other):
        return self.x == other.x and self.y == other.y
`,
  l8m2: `class Animal:
    def __init__(self, name):
        self.name = name

    def describe(self):
        return f"{self.name} makes a sound"


class Dog(Animal):
    def __init__(self, name, tricks):
        super().__init__(name)
        self.tricks = tricks

    def describe(self):
        return f"{self.name} barks and knows {len(self.tricks)} tricks"
`,
  l8m3: `class Team:
    def __init__(self, name):
        self.name = name
        self.members = []

    def add(self, who):
        self.members.append(who)
        return len(self.members)
`,
  l8boss: `class Item:
    def __init__(self, name, price, qty=1):
        self.name = name
        self.price = price
        self.qty = qty


class Cart:
    def __init__(self):
        self.items = []

    def add(self, item):
        for existing in self.items:
            if existing.name == item.name:
                existing.qty += item.qty
                return
        self.items.append(item)

    def total(self):
        return sum(i.price * i.qty for i in self.items)

    def remove(self, name):
        self.items = [i for i in self.items if i.name != name]

    def __len__(self):
        return sum(i.qty for i in self.items)
`,
  l9m1: `def countdown(n):
    while n > 0:
        yield n
        n -= 1
`,
  l9m2: `def repeat(n):
    def decorator(fn):
        def wrapper(*args, **kwargs):
            results = []
            for _ in range(n):
                results.append(fn(*args, **kwargs))
            return results
        return wrapper
    return decorator
`,
  l9m3: `def running_total(nums):
    total = 0
    for n in nums:
        total += n
        yield total
`,
  l9boss: `def compose(f, g):
    return lambda x: f(g(x))


def memoize(fn):
    cache = {}

    def wrapper(n):
        if n not in cache:
            cache[n] = fn(n)
        return cache[n]

    return wrapper


def group_by(items, key):
    groups = {}
    for item in items:
        groups.setdefault(key(item), []).append(item)
    return groups


def take_while(pred, items):
    out = []
    for x in items:
        if not pred(x):
            break
        out.append(x)
    return out
`,
  l10m1: `def bsearch(items, target):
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
`,
  l10m2: `def is_anagram(a, b):
    a = a.lower().replace(" ", "")
    b = b.lower().replace(" ", "")
    return sorted(a) == sorted(b)
`,
  l10m3: `def to_roman(n):
    pairs = [(1000, "M"), (900, "CM"), (500, "D"), (400, "CD"), (100, "C"), (90, "XC"),
             (50, "L"), (40, "XL"), (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")]
    out = ""
    for value, symbol in pairs:
        while n >= value:
            out += symbol
            n -= value
    return out
`,
  l10boss: `def is_prime(n):
    if n < 2:
        return False
    for i in range(2, int(n ** 0.5) + 1):
        if n % i == 0:
            return False
    return True


def fizzbuzz(n):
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


def gcd(a, b):
    while b:
        a, b = b, a % b
    return a


def top_words(text, k):
    counts = {}
    for w in text.lower().split():
        counts[w] = counts.get(w, 0) + 1
    ranked = sorted(counts, key=lambda w: (-counts[w], w))
    return ranked[:k]


def balanced(s):
    depth = 0
    for ch in s:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
            if depth < 0:
                return False
    return depth == 0
`,
};