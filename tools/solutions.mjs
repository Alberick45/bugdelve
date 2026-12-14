// Reference solutions. NOT loaded by the game - only by tools/validate.mjs
// to prove every level is solvable and every buggy program really fails.
export const SOLUTIONS = {
  l1m1: `def numbers_up_to(n):
    result = []
    for i in range(1, n + 1):
        result.append(i)
    return result
`,
  l1m2: `def total(nums):
    s = 0
    for n in nums:
        s += n
    return s
`,
  l1m3: `def shout(word):
    return word.upper() + "!"
`,
  l1boss: `def evens(nums):
    return [n for n in nums if n % 2 == 0]


def average(nums):
    return sum(nums) / len(nums)


def count_vowels(text):
    count = 0
    for ch in text:
        if ch.lower() in "aeiou":
            count += 1
    return count
`,
  l2m1: `def add_item(item, bag=None):
    if bag is None:
        bag = []
    bag.append(item)
    return bag
`,
  l2m2: `def word_count(text):
    counts = {}
    for w in text.split():
        counts[w] = counts.get(w, 0) + 1
    return counts
`,
  l2m3: `def is_palindrome(s):
    cleaned = "".join(c.lower() for c in s if c.isalnum())
    return cleaned == cleaned[::-1]
`,
  l2boss: `def merge_inventories(a, b):
    result = dict(a)
    for item, qty in b.items():
        result[item] = result.get(item, 0) + qty
    return result


def most_common(inv):
    best = None
    for item in inv:
        if best is None or inv[item] > inv[best]:
            best = item
    return best


def remove_empty(inv):
    for item in list(inv):
        if inv[item] == 0:
            del inv[item]
    return inv
`,
  l3m1: `def caesar(text, shift):
    out = ""
    for ch in text:
        if ch.isalpha():
            base = ord("A") if ch.isupper() else ord("a")
            out += chr((ord(ch) - base + shift) % 26 + base)
        else:
            out += ch
    return out
`,
  l3m2: `def parse_config(line):
    config = {}
    for pair in line.split(";"):
        if not pair:
            continue
        key, value = pair.split("=")
        config[key] = int(value) if value.isdigit() else value
    return config
`,
  l3m3: `def to_binary(n):
    if n == 0:
        return "0"
    bits = ""
    while n > 0:
        bits = str(n % 2) + bits
        n //= 2
    return bits
`,
  l3boss: `def caesar_decode(text, shift):
    out = []
    for ch in text:
        if ch.isalpha():
            base = ord("A") if ch.isupper() else ord("a")
            out.append(chr((ord(ch) - base - shift) % 26 + base))
        else:
            out.append(ch)
    return "".join(out)


def extract_digits(text):
    return int("".join(c for c in text if c.isdigit()))


def unlock(cipher, shift):
    plain = caesar_decode(cipher, shift)
    code = extract_digits(plain)
    if code % 7 == 0:
        return "OPEN"
    return "LOCKED"
`,
  l4m1: `class Stack:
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
`,
  l4m2: `import json

RESPONSE = '{"status": "ok", "data": {"users": [{"name": "Ana", "age": 31}, {"name": "Bo", "age": 17}, {"name": "Cy", "age": 45}, {"name": "Di", "age": 18}]}}'


def adult_names():
    payload = json.loads(RESPONSE)
    users = payload["data"]["users"]
    return [u["name"] for u in users if u["age"] >= 18]
`,
  l4m3: `class RateLimiter:
    def __init__(self, limit):
        self.limit = limit
        self.calls = 0

    def allow(self):
        if self.calls >= self.limit:
            return False
        self.calls += 1
        return True
`,
  l4boss: `class Account:
    def __init__(self, owner, balance=0):
        self.owner = owner
        self.balance = balance
        self.history = []

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("amount must be positive")
        self.balance += amount
        self.history.append(("deposit", amount))

    def withdraw(self, amount):
        if amount > self.balance:
            raise ValueError("insufficient funds")
        self.balance -= amount
        self.history.append(("withdraw", amount))

    def transfer(self, other, amount):
        self.withdraw(amount)
        other.deposit(amount)

    def __str__(self):
        return f"{self.owner}: \${self.balance:.2f}"
`,
  l5m1: `def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)
`,
  l5m2: `def flatten(items):
    flat = []
    for x in items:
        if isinstance(x, list):
            flat.extend(flatten(x))
        else:
            flat.append(x)
    return flat
`,
  l5m3: `def sort_words(words):
    return sorted(words, key=lambda w: (len(w), w))
`,
  l5boss: `def parse_scores(text):
    scores = {}
    for part in text.split(","):
        name, value = part.split(":")
        if value.isdigit():
            scores[name] = int(value)
    return scores


def top_player(scores):
    if not scores:
        return None
    return max(scores, key=scores.get)


def median(nums):
    nums = sorted(nums)
    mid = len(nums) // 2
    if len(nums) % 2 == 0:
        return (nums[mid - 1] + nums[mid]) / 2
    return nums[mid]


def rank(scores):
    return sorted(scores, key=scores.get, reverse=True)


def normalize(scores):
    hi = max(scores.values())
    return {n: round(v * 100 / hi) for n, v in scores.items()}
`,
};