// The waiting-room library: short Python lessons. Each book has runnable example code ("Try it" in the lesson window).
const L = (id, title, color, topic, text, code, tip) => ({ id, title, color, topic, text, code, tip });

export const LESSONS = [
  L('vars', 'Variables & Types', '#c0392b', 'basics',
    ['A variable is a name for a value. Python works out the type by itself.', 'Use type() to look, and int(), float(), str() to convert.'],
`age = 15
price = 9.99
name = "Ada"
print(age, type(age))
print(price, type(price))
print(name, type(name))
print(int("42") + 1)`,
    'Bug alert: input and file data usually arrive as strings. "5" + 1 is an error; int("5") + 1 is 6.'),

  L('str', 'Strings', '#d35400', 'basics',
    ['Strings are text in quotes. Methods like upper(), lower(), strip(), split() return NEW strings.', 'A method needs parentheses: text.upper() runs it, text.upper only names it.'],
`text = "  Hello, World  "
print(text.strip())
print(text.upper())
print("a,b,c".split(","))
print("-".join(["x", "y", "z"]))
print(len("python"))`,
    'Strings never change in place. text.upper() does not modify text: store the result.'),

  L('fstr', 'f-Strings', '#e67e22', 'basics',
    ['Put f in front of a string and write values inside { }.', 'You can format numbers: {x:.2f} gives 2 decimals.'],
`name = "Ada"
score = 93.456
print(f"{name} scored {score:.1f}")
print(f"{2 + 3} is five")
print(f"{name!r}")`,
    'Handy for debugging: print(f"{x=}") shows both the name and the value.'),

  L('math', 'Numbers & Math', '#f39c12', 'basics',
    ['/ is true division, // is floor division, % is the remainder, ** is power.', 'round() rounds to the nearest, abs() removes the sign.'],
`print(7 / 2)
print(7 // 2)
print(7 % 2)
print(2 ** 10)
print(round(3.14159, 2))
print(abs(-5))`,
    'Off-by-one and "my average is wrong" bugs often come from // instead of /.'),

  L('bool', 'Truthiness', '#27ae60', 'basics',
    ['Conditions are True or False. Empty things count as False: 0, "", [], {}, None.', 'Use and, or, not. "and" binds tighter than "or": use parentheses when unsure.'],
`print(bool(0), bool(""), bool([]), bool("hi"), bool([0]))
x = 5
print(x > 3 and x < 10)
print(not (x == 5))
print(1 < x < 10)`,
    'Bug alert: "a < 0 and a > 150" can never be true. You almost always mean "or" there.'),

  L('if', 'if / elif / else', '#16a085', 'control',
    ['Indentation is syntax. Python tries each branch from the top and runs the first one that is true.'],
`def grade(score):
    if score >= 90:
        return "A"
    elif score >= 80:
        return "B"
    else:
        return "C"

print(grade(95), grade(85), grade(10))`,
    'Order matters: check the most specific case first (FizzBuzz: test 15 before 3 and 5).'),

  L('for', 'for Loops', '#2980b9', 'loops',
    ['for visits every item of a sequence. You rarely need an index.', 'enumerate() gives index and item, zip() walks two lists together.'],
`for ch in "abc":
    print(ch)
for i, fruit in enumerate(["apple", "kiwi"]):
    print(i, fruit)
for a, b in zip([1, 2], ["x", "y"]):
    print(a, b)`,
    'Never add or remove items of a list/dict while looping over it: loop over a copy, list(d).'),

  L('while', 'while Loops', '#2471a3', 'loops',
    ['while repeats as long as its condition is true. Make sure something changes, or it never ends.', 'break leaves the loop, continue skips to the next round.'],
`n = 5
while n > 0:
    print(n)
    n -= 1
print("liftoff")`,
    'Infinite loop? Print the variable that should change. The game stops code after 5 seconds.'),

  L('range', 'range & Off-by-One', '#1f618d', 'loops',
    ['range(stop) counts from 0 up to stop - 1. range(start, stop, step) is flexible.', 'The stop value is excluded: that single fact causes half of all beginner bugs.'],
`print(list(range(5)))
print(list(range(1, 6)))
print(list(range(0, 10, 3)))
print(list(range(5, 0, -1)))`,
    'To include n, use range(1, n + 1).'),

  L('list', 'Lists', '#8e44ad', 'data',
    ['A list is an ordered, changeable collection.', 'append adds one item, extend adds many, pop removes by position, sort() changes the list in place.'],
`xs = [3, 1, 2]
xs.append(4)
xs.extend([5, 6])
print(xs, len(xs))
print(xs.pop(), xs)
print(sorted(xs), xs)
print(2 in xs)`,
    'xs.append([1, 2]) adds the list as ONE item. Use extend to add its elements.'),

  L('slice', 'Slicing', '#9b59b6', 'data',
    ['seq[start:stop:step] works on lists and strings. Negative indexes count from the end.', 'Slices never raise IndexError; they just give less.'],
`xs = [10, 20, 30, 40, 50]
print(xs[1:3])
print(xs[:2], xs[2:])
print(xs[-2:])
print(xs[::-1])
print(xs[-0:])`,
    'xs[-n:] with n = 0 is the WHOLE list, because -0 is 0. Guard n <= 0.'),

  L('tuple', 'Tuples & Sets', '#a569bd', 'data',
    ['A tuple is a fixed list: (1, 2). A set keeps unique items and has no order.', 'Use tuples as dictionary keys; use sets for fast "is it in there?" and removing duplicates.'],
`point = (3, 4)
x, y = point
print(x, y)
s = {1, 2, 2, 3}
print(s, len(s))
print({1, 2} & {2, 3}, {1, 2} | {2, 3})`,
    'list(set(items)) removes duplicates but forgets the order.'),

  L('dict', 'Dictionaries', '#6c3483', 'data',
    ['A dict maps keys to values. d[key] raises KeyError if missing; d.get(key, default) is safe.', 'items() gives pairs, setdefault creates a value on first use.'],
`d = {"a": 1}
d["b"] = 2
print(d.get("z", 0))
for k, v in d.items():
    print(k, v)
counts = {}
for w in "to be or not to be".split():
    counts[w] = counts.get(w, 0) + 1
print(counts)`,
    'Counting pattern: counts[w] = counts.get(w, 0) + 1. Plain counts[w] += 1 crashes on the first word.'),

  L('func', 'Functions', '#c0392b', 'functions',
    ['def names a reusable block. Parameters go in, return sends a value out.', 'A function without return gives back None.'],
`def area(w, h):
    return w * h

print(area(3, 4))

def no_return(x):
    x * 2

print(no_return(5))`,
    'If your function prints the right thing but tests fail, check you used return, not print.'),

  L('default', 'Default Arguments', '#e74c3c', 'functions',
    ['Defaults like def f(x, n=10) are handy.', 'BUT the default is created once. A mutable default ([] or {}) is shared by every call!'],
`def bad(item, bag=[]):
    bag.append(item)
    return bag

print(bad(1), bad(2))

def good(item, bag=None):
    if bag is None:
        bag = []
    bag.append(item)
    return bag

print(good(1), good(2))`,
    'The golden rule: default to None, create the list inside the function.'),

  L('retprint', 'return vs print', '#ec7063', 'functions',
    ['print shows something to a human. return hands a value back to the code that called you.', 'Tests (and other functions) can only use what you return.'],
`def add_print(a, b):
    print(a + b)

def add_return(a, b):
    return a + b

x = add_print(1, 2)
y = add_return(1, 2)
print(x, y)`,
    'You can return multiple values as a tuple: return a, b.'),

  L('comp', 'Comprehensions', '#1abc9c', 'data',
    ['[expr for x in items if cond] builds a list in one line. Same idea for dicts and sets.'],
`squares = [n * n for n in range(1, 6)]
evens = [n for n in range(10) if n % 2 == 0]
lengths = {w: len(w) for w in ["a", "bb", "ccc"]}
print(squares, evens, lengths)`,
    'Keep them short. If it needs two ifs and a nested loop, write a normal loop.'),

  L('sort', 'sorted & key=', '#48c9b0', 'data',
    ['sorted(items, key=f) sorts by what f returns. A tuple key sorts by several things in order.', 'reverse=True flips everything, including your tie-breaks.'],
`words = ["pear", "fig", "apple", "kiwi"]
print(sorted(words))
print(sorted(words, key=len))
print(sorted(words, key=lambda w: (len(w), w)))
print(sorted(words, key=lambda w: (-len(w), w)))`,
    'Sort by length descending AND alphabetical: use -len(w), not reverse=True.'),

  L('try', 'try / except', '#d4ac0d', 'errors',
    ['try runs code that might fail; except catches a specific error type.', 'Catch the RIGHT exception: dividing by zero is ZeroDivisionError, a missing key is KeyError, bad int() is ValueError.'],
`def safe_int(text):
    try:
        return int(text)
    except ValueError:
        return None

print(safe_int("12"), safe_int("x"))
try:
    1 / 0
except ZeroDivisionError as e:
    print("caught:", e)`,
    'A bare "except: pass" hides bugs. Catch what you expect and handle it.'),

  L('trace', 'Reading Tracebacks', '#b7950b', 'errors',
    ['Read a traceback from the BOTTOM: the last line says the error type and message. The line above shows where.', 'The editor prints "ErrorType on line N" and highlights the line.'],
`def risky(xs):
    return xs[10]

try:
    risky([1, 2, 3])
except IndexError as e:
    print("IndexError:", e)
try:
    {"a": 1}["b"]
except KeyError as e:
    print("KeyError:", e)`,
    'IndexError = position too big, KeyError = missing key, TypeError = wrong kind of value, NameError = typo.'),

  L('dbg', 'Debugging with print', '#7d6608', 'errors',
    ['The fastest debugger is print. Print the inputs, the loop variable and the result of each step.', 'Fog monsters hide their tests: this is exactly the skill you need.'],
`def to_binary(n):
    bits = ""
    while n > 0:
        bits = str(n % 2) + bits
        n //= 2
        print("n is now", n, "bits:", bits)
    return bits

print(repr(to_binary(5)))
print(repr(to_binary(0)))`,
    'Test the edges: 0, 1, negative numbers, empty lists, one element, very big values.'),

  L('class', 'Classes & self', '#2e4053', 'objects',
    ['A class bundles data and behaviour. __init__ runs when you create an object; self is the object.', 'Data you want to keep belongs on self.'],
`class Counter:
    def __init__(self):
        self.value = 0

    def increment(self):
        self.value += 1

c = Counter()
c.increment()
c.increment()
print(c.value)`,
    'value = 0 inside __init__ vanishes. self.value = 0 stays. A list in the class body is shared by all objects.'),

  L('inherit', 'Inheritance & super()', '#34495e', 'objects',
    ['class Dog(Animal) reuses Animal. If the child defines __init__, it must call super().__init__(...) to set up the parent part.'],
`class Animal:
    def __init__(self, name):
        self.name = name

class Dog(Animal):
    def __init__(self, name, tricks):
        super().__init__(name)
        self.tricks = tricks

d = Dog("Rex", ["sit"])
print(d.name, d.tricks)`,
    'AttributeError on something the parent sets? You probably forgot super().__init__().'),

  L('gen', 'Generators', '#5dade2', 'advanced',
    ['A function with yield produces values one at a time and pauses in between.', 'Wrap with list() to see them all.'],
`def countdown(n):
    while n > 0:
        yield n
        n -= 1

print(list(countdown(3)))

def running_total(nums):
    total = 0
    for n in nums:
        total += n
        yield total

print(list(running_total([1, 2, 3])))`,
    'Update state first, then yield the new state: otherwise the output is one step late.'),

  L('deco', 'Decorators', '#3498db', 'advanced',
    ['A decorator is a function that takes a function and returns a wrapped one. @name is shorthand for f = name(f).', 'Use *args, **kwargs so the wrapper accepts anything.'],
`def shout(fn):
    def wrapper(*args, **kwargs):
        return fn(*args, **kwargs).upper()
    return wrapper

@shout
def greet(name):
    return "hello " + name

print(greet("ada"))`,
    'Forgetting to return the wrapped result makes your function return None.'),

  L('lambda', 'lambda, map, filter', '#5499c7', 'advanced',
    ['lambda x: x * 2 is a tiny anonymous function. map applies it, filter keeps items where it is true.', 'compose(f, g)(x) is f(g(x)): the INNER function runs first.'],
`double = lambda x: x * 2
print(list(map(double, [1, 2, 3])))
print(list(filter(lambda n: n % 2 == 0, range(8))))
compose = lambda f, g: (lambda x: f(g(x)))
print(compose(str, abs)(-3))`,
    'Prefer a list comprehension over map/filter when it reads clearer.'),

  L('scope', 'Scope & Closures', '#2874a6', 'advanced',
    ['Variables created in a function are local. An inner function can read the outer one (a closure), which is how decorators and memoize remember things.'],
`def make_counter():
    count = 0
    def inc():
        nonlocal count
        count += 1
        return count
    return inc

c = make_counter()
print(c(), c(), c())`,
    'Assigning to a name inside a function makes it local, unless you say nonlocal or global.'),

  L('recur', 'Recursion', '#117a65', 'advanced',
    ['A recursive function calls itself on a smaller problem. It needs a BASE CASE that stops.', 'Missing base case = RecursionError.'],
`def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)

print(factorial(5))

def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)

print([fib(i) for i in range(8)])`,
    'Check every input that should stop: 0 AND 1 for fib, 0 for power/factorial.'),
];