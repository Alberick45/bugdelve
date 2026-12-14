// Levels 8-10.
const T = (call, expect, o = {}) => ({ call, expect, ...o });

export const LATE_LEVELS = [
  // ───────────────────────────── LEVEL 8 ─────────────────────────────
  {
    id: 8,
    name: 'Clockwork Citadel',
    subtitle: 'Level 8 · Classes & Inheritance',
    intro: 'Gears turn in the dark. Objects inherit, share, and forget to call super().',
    theme: { wall: [92, 100, 108], floor: [70, 76, 84], fog: 0x05080c, fogDensity: 0.05, torch: 0xffe09a, ambient: 0x1c2a36, accent: 0xffd070, runes: true },
    monsters: [
      {
        id: 'l8m1', name: 'Vector Gear', kind: 'beetle', color: 0x8a6a2a, glow: 0xffd060, pos: [-1.8, -5],
        title: 'The Lopsided Sum',
        story: 'It adds two vectors, but only ever looks at one of them.',
        task: 'Vec(x, y) + Vec(a, b) == Vec(x + a, y + b).',
        code: `class Vec:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __add__(self, other):
        return Vec(self.x + other.x, self.y + self.y)

    def __eq__(self, other):
        return self.x == other.x and self.y == other.y

print(Vec(1, 2) + Vec(3, 4) == Vec(4, 6))
`,
        tests: [T('Vec(1, 2) + Vec(3, 4) == Vec(4, 6)', 'True'), T('Vec(0, 0) + Vec(5, -2) == Vec(5, -2)', 'True')],
      },
      {
        id: 'l8m2', name: 'Inherit Cog', kind: 'spider', color: 0x3a4a5a, glow: 0x6ad4ff, pos: [2, -13],
        title: 'The Forgotten Parent',
        story: 'A child class that never introduced itself to its parent.',
        task: 'Dog extends Animal. Dog("Rex", ["sit", "roll"]).describe() == "Rex barks and knows 2 tricks".',
        code: `class Animal:
    def __init__(self, name):
        self.name = name

    def describe(self):
        return f"{self.name} makes a sound"


class Dog(Animal):
    def __init__(self, name, tricks):
        self.tricks = tricks

    def describe(self):
        return f"{self.name} barks and knows {len(self.tricks)} tricks"
`,
        tests: [
          T('Dog("Rex", ["sit", "roll"]).describe()', '"Rex barks and knows 2 tricks"'),
          T('Animal("Cat").describe()', '"Cat makes a sound"'),
        ],
      },
      {
        id: 'l8m3', name: 'Shared Spring', kind: 'larva', color: 0x6a5a3a, glow: 0xffb04a, pos: [-1.5, -22],
        title: 'The Communal Team',
        story: 'Every team shares one roster. The spring leaks members into everybody.',
        task: 'Each Team has its OWN list of members. add(who) returns the new member count.',
        code: `class Team:
    members = []

    def __init__(self, name):
        self.name = name

    def add(self, who):
        self.members.append(who)
        return len(self.members)
`,
        tests: [
          T('(a.members, b.members)', "(['x'], ['y'])", { setup: "a = Team('a')\nb = Team('b')\na.add('x')\nb.add('y')" }),
          T("[Team('p').add('i'), Team('q').add('j')]", '[1, 1]'),
        ],
      },
    ],
    boss: {
      id: 'l8boss', name: 'Clockwork Overseer', kind: 'boss', color: 0x4a4a52, glow: 0xffc040, pos: [0, -52], bugs: 4,
      title: 'Boss: The Clockwork Overseer',
      story: 'A shopping cart built from cogs. Four loose gears.',
      task: 'Cart.add(item): if an item with that name exists, ADD to its qty, else append. total(): sum of price * qty. remove(name): drop that item. len(cart): total number of units (sum of qty).',
      code: `class Item:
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
                existing.qty = item.qty
                return
        self.items.append(item)

    def total(self):
        return sum(i.price for i in self.items)

    def remove(self, name):
        self.items = [i for i in self.items if i.name == name]

    def __len__(self):
        return len(self.items)
`,
      tests: [
        T('c.items[0].qty', '4', { group: 0, label: 'add merges quantity', setup: "c = Cart()\nc.add(Item('pen', 2))\nc.add(Item('pen', 2, 3))" }),
        T('c.total()', '11', { group: 1, label: 'total', setup: "c = Cart()\nc.add(Item('pen', 2, 3))\nc.add(Item('ink', 5))" }),
        T("[i.name for i in c.items]", "['ink']", { group: 2, label: 'remove', setup: "c = Cart()\nc.add(Item('pen', 2))\nc.add(Item('ink', 5))\nc.remove('pen')" }),
        T('len(c)', '5', { group: 3, label: '__len__', setup: "c = Cart()\nc.add(Item('pen', 2, 3))\nc.add(Item('ink', 5, 2))" }),
      ],
      headNames: ['add()', 'total()', 'remove()', '__len__()'],
    },
    clues: [
      { id: 'l8c1', for: 'l8m1', pos: [4.7, -9], text: 'Look at the second argument of Vec(...) in __add__. Which y values should be added?' },
      { id: 'l8c2', for: 'l8m2', pos: [-4.7, -17], text: 'Call super().__init__(name) inside Dog.__init__.' },
      { id: 'l8c3', for: 'l8m3', pos: [4.7, -26], text: 'A list defined in the class body is shared by all instances. Create it in __init__ with self.members = [].' },
      { id: 'l8c4', for: 'l8boss', pos: [-4.7, -31], text: 'Use += for quantities, multiply price by qty, keep items whose name is NOT the removed one, and sum quantities for len.' },
    ],
  },

  // ───────────────────────────── LEVEL 9 ─────────────────────────────
  {
    id: 9,
    name: 'Canyon of Closures',
    subtitle: 'Level 9 · Generators, Decorators & Functions',
    intro: 'Functions that return functions, loops that pause mid-air. The canyon echoes with lambdas.',
    theme: { wall: [128, 88, 66], floor: [100, 70, 54], fog: 0x120704, fogDensity: 0.05, torch: 0xff7a3c, ambient: 0x3a1a0c, accent: 0xffa05c },
    monsters: [
      {
        id: 'l9m1', name: 'Generator Eel', kind: 'larva', color: 0x3a6a6a, glow: 0x5affd0, pos: [-1.8, -5],
        title: 'One Step Too Far',
        story: 'It counts down to launch, but also launches at zero.',
        task: 'countdown(n) is a generator yielding n, n-1, ..., 1. list(countdown(3)) == [3, 2, 1].',
        code: `def countdown(n):
    while n >= 0:
        yield n
        n -= 1

print(list(countdown(3)))
`,
        tests: [T('list(countdown(3))', '[3, 2, 1]'), T('list(countdown(0))', '[]'), T('list(countdown(1))', '[1]')],
      },
      {
        id: 'l9m2', name: 'Decorator Imp', kind: 'wasp', color: 0xb06a2a, glow: 0xffe05a, pos: [2, -13],
        title: 'The Forgetful Wrapper',
        story: 'It repeats your function n times, then throws away all but the last answer.',
        task: '@repeat(n) makes a function run n times and return a LIST of all n results.',
        code: `def repeat(n):
    def decorator(fn):
        def wrapper(*args, **kwargs):
            for _ in range(n):
                result = fn(*args, **kwargs)
            return result
        return wrapper
    return decorator
`,
        tests: [
          T('hi(4)', '[8, 8, 8]', { setup: '@repeat(3)\ndef hi(x):\n    return x * 2' }),
          T('(f(), len(calls))', '([None, None], 2)', { setup: 'calls = []\n@repeat(2)\ndef f():\n    calls.append(1)' }),
        ],
      },
      {
        id: 'l9m3', name: 'Lazy Lurker', kind: 'spider', color: 0x6a3a2a, glow: 0xff8a4a, pos: [-1.5, -22], fog: true,
        title: 'The Late Total (print debugging!)',
        story: 'Hidden tests again. It yields the total BEFORE it has counted the number.',
        task: 'running_total(nums) is a generator of cumulative sums: list(running_total([1, 2, 3])) == [1, 3, 6].',
        code: `def running_total(nums):
    total = 0
    for n in nums:
        yield total
        total += n

print(list(running_total([1, 2, 3])))
`,
        tests: [
          T('list(running_total([1, 2, 3]))', '[1, 3, 6]', { hidden: true }),
          T('list(running_total([]))', '[]', { hidden: true }),
          T('list(running_total([5]))', '[5]', { hidden: true }),
        ],
      },
    ],
    boss: {
      id: 'l9boss', name: 'Lambda Leviathan', kind: 'boss', color: 0x6a3a2a, glow: 0xff9a3a, pos: [0, -52], bugs: 4,
      title: 'Boss: The Lambda Leviathan',
      story: 'It is made entirely of functions that return functions.',
      task: 'compose(f, g)(x) == f(g(x)). memoize(fn) caches results so fn runs once per argument. group_by(items, key) -> {key(item): [items...]} (all items kept). take_while(pred, items) returns items until the first one that fails pred.',
      code: `def compose(f, g):
    return lambda x: g(f(x))


def memoize(fn):
    cache = {}

    def wrapper(n):
        if n in cache:
            return cache[n]
        return fn(n)

    return wrapper


def group_by(items, key):
    groups = {}
    for item in items:
        groups[key(item)] = [item]
    return groups


def take_while(pred, items):
    out = []
    for x in items:
        if pred(x):
            out.append(x)
    return out
`,
      tests: [
        T('compose(lambda x: x + 1, lambda x: x * 2)(5)', '11', { group: 0, label: 'compose' }),
        T('compose(str, abs)(-3)', "'3'", { group: 0, label: 'compose' }),
        T('(m(3), len(calls))', '(9, 2)', { group: 1, label: 'memoize', setup: 'calls = []\ndef sq(n):\n    calls.append(n)\n    return n * n\nm = memoize(sq)\nm(3)\nm(3)\nm(4)' }),
        T('group_by(["apple", "avocado", "bean"], lambda s: s[0])', '{"a": ["apple", "avocado"], "b": ["bean"]}', { group: 2, label: 'group_by' }),
        T('take_while(lambda x: x < 3, [1, 2, 5, 1])', '[1, 2]', { group: 3, label: 'take_while' }),
        T('take_while(lambda x: x > 0, [])', '[]', { group: 3, label: 'take_while' }),
      ],
      headNames: ['compose()', 'memoize()', 'group_by()', 'take_while()'],
    },
    clues: [
      { id: 'l9c1', for: 'l9m1', pos: [4.7, -9], text: 'The loop condition lets n reach 0. Which comparison stops before 0?' },
      { id: 'l9c2', for: 'l9m2', pos: [-4.7, -17], text: 'Collect each result in a list inside wrapper and return the list.' },
      { id: 'l9c3', for: 'l9m3', pos: [4.7, -26], text: 'Update the total first, then yield it.' },
      { id: 'l9c4', for: 'l9boss', pos: [-4.7, -31], text: 'f(g(x)) means g runs first. Store results in cache before returning. Use setdefault(...).append for groups. Add a break when the predicate fails.' },
    ],
  },
];