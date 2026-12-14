// Puzzle bank, tiers 1-2 (loops, strings, dicts). See bank_util.js for the format.
import { E, V } from './bank_util.js';

export const BANK1 = [
  E('acc', 1, ['total', 'add_all', 'sum_up'], 'Sum', 'It eats numbers but forgets what it ate before.', [
    V('{fn}(nums) returns the sum of the numbers in the list.', 'The line "s = n" overwrites the total each time. Which operator adds to a variable?',
`def {fn}(nums):
    s = 0
    for n in nums:
        s = n
    return s
`,
`def {fn}(nums):
    s = 0
    for n in nums:
        s += n
    return s
`, [['{fn}([1, 2, 3, 4])', '10'], ['{fn}([])', '0'], ['{fn}([-5, 5, 10])', '10']]),
    V('{fn}(nums) returns the PRODUCT of the numbers (the product of an empty list is 1).', 'Anything multiplied by 0 stays 0. What should the starting value be?',
`def {fn}(nums):
    p = 0
    for n in nums:
        p *= n
    return p
`,
`def {fn}(nums):
    p = 1
    for n in nums:
        p *= n
    return p
`, [['{fn}([2, 3, 4])', '24'], ['{fn}([])', '1'], ['{fn}([5])', '5']]),
    V('{fn}(nums) returns the LARGEST number (lists may contain only negatives).', 'What if every number is below 0? Is 0 a safe starting value?',
`def {fn}(nums):
    best = 0
    for n in nums:
        if n > best:
            best = n
    return best
`,
`def {fn}(nums):
    best = nums[0]
    for n in nums:
        if n > best:
            best = n
    return best
`, [['{fn}([3, 9, 2])', '9'], ['{fn}([-5, -2, -9])', '-2'], ['{fn}([4])', '4']]),
  ], { fog: true }),

  E('rng', 1, ['numbers_up_to', 'count_to', 'one_to'], 'Range', 'It always loses the last number.', [
    V('{fn}(n) returns the list [1, 2, ..., n].', 'range(1, n) stops BEFORE n.',
`def {fn}(n):
    result = []
    for i in range(1, n):
        result.append(i)
    return result
`,
`def {fn}(n):
    result = []
    for i in range(1, n + 1):
        result.append(i)
    return result
`, [['{fn}(10)', 'list(range(1, 11))'], ['{fn}(1)', '[1]'], ['{fn}(0)', '[]']]),
    V('{fn}(n) returns the even numbers from 2 up to and including n.', 'The stop value of range is exclusive.',
`def {fn}(n):
    return list(range(2, n, 2))
`,
`def {fn}(n):
    return list(range(2, n + 1, 2))
`, [['{fn}(10)', '[2, 4, 6, 8, 10]'], ['{fn}(2)', '[2]'], ['{fn}(1)', '[]']]),
    V('{fn}(n) returns the squares 1, 4, 9, ... up to n * n.', 'range(1, n) misses n itself.',
`def {fn}(n):
    return [i * i for i in range(1, n)]
`,
`def {fn}(n):
    return [i * i for i in range(1, n + 1)]
`, [['{fn}(4)', '[1, 4, 9, 16]'], ['{fn}(1)', '[1]'], ['{fn}(0)', '[]']]),
  ]),

  E('txt', 1, ['restyle', 'make_text', 'dress_up'], 'Text', 'It tries to restyle words but only buzzes an error.', [
    V('{fn}(word) returns the word in UPPERCASE followed by "!".', 'upper is a method: it needs parentheses to run.',
`def {fn}(word):
    return word.upper + "!"
`,
`def {fn}(word):
    return word.upper() + "!"
`, [['{fn}("hi")', '"HI!"'], ['{fn}("debug")', '"DEBUG!"'], ['{fn}("")', '"!"']]),
    V('{fn}(text) returns the text in lowercase followed by "...".', 'lower is a method: call it.',
`def {fn}(text):
    return text.lower + "..."
`,
`def {fn}(text):
    return text.lower() + "..."
`, [['{fn}("HELLO")', '"hello..."'], ['{fn}("Hi There")', '"hi there..."']]),
    V('{fn}(text) returns the text in Title Case.', 'title is a method: call it.',
`def {fn}(text):
    return text.title
`,
`def {fn}(text):
    return text.title()
`, [['{fn}("hello world")', '"Hello World"'], ['{fn}("python")', '"Python"']]),
    V('{fn}(text) returns the text without leading/trailing spaces.', 'Forgot the parentheses again?',
`def {fn}(text):
    return text.strip
`,
`def {fn}(text):
    return text.strip()
`, [['{fn}("  hi  ")', '"hi"'], ['{fn}("x")', '"x"'], ['{fn}("   ")', '""']]),
  ]),

  E('flt', 1, ['keep_evens', 'only_even', 'evens'], 'Filter', 'It keeps exactly the wrong half of the numbers.', [
    V('{fn}(nums) keeps only the EVEN numbers.', 'Even means n % 2 == 0.',
`def {fn}(nums):
    return [n for n in nums if n % 2 == 1]
`,
`def {fn}(nums):
    return [n for n in nums if n % 2 == 0]
`, [['{fn}([1, 2, 3, 4, 5, 6])', '[2, 4, 6]'], ['{fn}([7, 9])', '[]']]),
    V('{fn}(nums) keeps only the numbers divisible by 3.', '"!=" keeps the wrong ones.',
`def {fn}(nums):
    return [n for n in nums if n % 3 != 0]
`,
`def {fn}(nums):
    return [n for n in nums if n % 3 == 0]
`, [['{fn}([1, 3, 4, 6, 9, 10])', '[3, 6, 9]'], ['{fn}([1, 2])', '[]']]),
    V('{fn}(nums) keeps only the numbers greater than 10.', 'Look at the comparison direction.',
`def {fn}(nums):
    return [n for n in nums if n < 10]
`,
`def {fn}(nums):
    return [n for n in nums if n > 10]
`, [['{fn}([5, 11, 10, 20])', '[11, 20]'], ['{fn}([1])', '[]']]),
  ]),

  E('avg', 1, ['average', 'mean_of'], 'Mean', 'It rounds everything down.', [
    V('{fn}(nums) is the true average (2.5, not 2).', '// is floor division; / divides precisely.',
`def {fn}(nums):
    return sum(nums) // len(nums)
`,
`def {fn}(nums):
    return sum(nums) / len(nums)
`, [['{fn}([1, 2, 3, 4])', '2.5'], ['{fn}([10, 20])', '15'], ['{fn}([7])', '7']]),
    V('{fn}(nums) is the average of the numbers.', 'How many numbers are there really?',
`def {fn}(nums):
    return sum(nums) / (len(nums) + 1)
`,
`def {fn}(nums):
    return sum(nums) / len(nums)
`, [['{fn}([2, 4])', '3'], ['{fn}([10])', '10']]),
  ]),

  E('cnt', 1, ['tally_chars', 'count_special'], 'Count', 'It counts only some of what it sees.', [
    V('{fn}(text) counts the vowels a, e, i, o, u in either case.', 'Uppercase vowels are not in "aeiou". Lower-case the character first.',
`def {fn}(text):
    count = 0
    for ch in text:
        if ch in "aeiou":
            count += 1
    return count
`,
`def {fn}(text):
    count = 0
    for ch in text:
        if ch.lower() in "aeiou":
            count += 1
    return count
`, [['{fn}("Programming Is Awesome")', '8'], ['{fn}("xyz")', '0']]),
    V('{fn}(text) counts the digit characters.', 'isdigit is a method: a bare "ch.isdigit" is always truthy.',
`def {fn}(text):
    count = 0
    for ch in text:
        if ch.isdigit:
            count += 1
    return count
`,
`def {fn}(text):
    count = 0
    for ch in text:
        if ch.isdigit():
            count += 1
    return count
`, [['{fn}("a1b22")', '3'], ['{fn}("abc")', '0']]),
    V('{fn}(text) counts the CAPITAL letters.', 'Which method checks for capitals?',
`def {fn}(text):
    count = 0
    for ch in text:
        if ch.islower():
            count += 1
    return count
`,
`def {fn}(text):
    count = 0
    for ch in text:
        if ch.isupper():
            count += 1
    return count
`, [['{fn}("Hello World")', '2'], ['{fn}("abc")', '0']]),
  ]),

  E('rev', 1, ['reverse_text', 'flip_text'], 'Mirror', 'It reflects things, but not quite.', [
    V('{fn}(text) returns the text reversed.', 'A slice step of 1 keeps the order. Which step reverses?',
`def {fn}(text):
    return text[::1]
`,
`def {fn}(text):
    return text[::-1]
`, [['{fn}("abc")', '"cba"'], ['{fn}("")', '""'], ['{fn}("a")', '"a"']]),
    V('{fn}(text) returns the words of the sentence in reverse order.', 'split() is a method: it needs parentheses.',
`def {fn}(text):
    return " ".join(text.split[::-1])
`,
`def {fn}(text):
    return " ".join(text.split()[::-1])
`, [['{fn}("one two three")', '"three two one"'], ['{fn}("solo")', '"solo"']]),
  ]),

  E('spr', 1, ['spread', 'span_of'], 'Range', 'It measures how far apart things are, wrongly.', [
    V('{fn}(nums) returns max minus min.', 'The spread is a DIFFERENCE.',
`def {fn}(nums):
    return max(nums) + min(nums)
`,
`def {fn}(nums):
    return max(nums) - min(nums)
`, [['{fn}([3, 9, 5])', '6'], ['{fn}([4])', '0']]),
    V('{fn}(nums) returns how many numbers are above the average.', 'Compare with the average, not the sum.',
`def {fn}(nums):
    avg = sum(nums) / len(nums)
    return len([n for n in nums if n > sum(nums)])
`,
`def {fn}(nums):
    avg = sum(nums) / len(nums)
    return len([n for n in nums if n > avg])
`, [['{fn}([1, 2, 3, 10])', '1'], ['{fn}([5, 5])', '0']]),
  ]),

  E('mut', 2, ['add_item', 'collect', 'remember'], 'Shared', 'Every call feeds the SAME bag.', [
    V('{fn}(item, bag=None) returns a list with item added. Each call without a bag must start with a NEW empty list.', 'A default value is created ONCE, at definition time. Use None as the default.',
`def {fn}(item, bag=[]):
    bag.append(item)
    return bag
`,
`def {fn}(item, bag=None):
    if bag is None:
        bag = []
    bag.append(item)
    return bag
`, [['[{fn}("a"), {fn}("b")]', '[["a"], ["b"]]'], ['{fn}("c", ["x"])', '["x", "c"]']]),
    V('{fn}(key, seen=None) records key in a dict and returns how many keys are known. A new call without `seen` starts empty.', 'Mutable defaults are shared between calls.',
`def {fn}(key, seen={}):
    seen[key] = True
    return len(seen)
`,
`def {fn}(key, seen=None):
    if seen is None:
        seen = {}
    seen[key] = True
    return len(seen)
`, [['[{fn}("a"), {fn}("b")]', '[1, 1]'], ['{fn}("a", {"x": 1})', '2']]),
  ]),

  E('wc', 2, ['word_count', 'tally'], 'Key', 'It explodes on the first new word.', [
    V('{fn}(text) returns {word: how many times it appears}.', 'A dict raises KeyError for missing keys. counts.get(w, 0) gives a default.',
`def {fn}(text):
    counts = {}
    for w in text.split():
        counts[w] += 1
    return counts
`,
`def {fn}(text):
    counts = {}
    for w in text.split():
        counts[w] = counts.get(w, 0) + 1
    return counts
`, [['{fn}("a b a")', '{"a": 2, "b": 1}'], ['{fn}("")', '{}'], ['{fn}("to be or not to be")', '{"to": 2, "be": 2, "or": 1, "not": 1}']]),
    V('{fn}(text) returns {letter: count} for every character of the text.', 'First sight of a key: there is nothing to add to yet.',
`def {fn}(text):
    freq = {}
    for ch in text:
        freq[ch] += 1
    return freq
`,
`def {fn}(text):
    freq = {}
    for ch in text:
        freq[ch] = freq.get(ch, 0) + 1
    return freq
`, [['{fn}("aab")', '{"a": 2, "b": 1}'], ['{fn}("")', '{}']]),
  ]),

  E('pal', 2, ['is_palindrome', 'reads_same'], 'Mirror', 'It decides badly what counts as a letter.', [
    V('{fn}(s) ignores case and anything that is not a letter or digit. "Madam" is a palindrome; "1a2" is not.', 'Two things are missing: lower-casing, and keeping digits (isalnum).',
`def {fn}(s):
    cleaned = "".join(c for c in s if c.isalpha())
    return cleaned == cleaned[::-1]
`,
`def {fn}(s):
    cleaned = "".join(c.lower() for c in s if c.isalnum())
    return cleaned == cleaned[::-1]
`, [['{fn}("A man, a plan, a canal: Panama")', 'True'], ['{fn}("Madam")', 'True'], ['{fn}("race a car")', 'False'], ['{fn}("1a2")', 'False']]),
  ], { fog: true }),

  E('mrg', 2, ['merge_inv', 'combine'], 'Dict', 'It merges inventories and ruins the originals.', [
    V('{fn}(a, b) returns a NEW dict adding quantities of shared keys; a must not change.', '"result = a" does not copy. dict(a) does.',
`def {fn}(a, b):
    result = a
    for k, v in b.items():
        result[k] = result.get(k, 0) + v
    return result
`,
`def {fn}(a, b):
    result = dict(a)
    for k, v in b.items():
        result[k] = result.get(k, 0) + v
    return result
`, [["(lambda a, b: ({fn}(a, b), a))({'x': 1}, {'x': 5})", "({'x': 6}, {'x': 1})"]]),
    V('{fn}(a, b) returns a new dict where quantities of shared keys are ADDED.', 'Assigning replaces; you want to add.',
`def {fn}(a, b):
    result = dict(a)
    for k, v in b.items():
        result[k] = v
    return result
`,
`def {fn}(a, b):
    result = dict(a)
    for k, v in b.items():
        result[k] = result.get(k, 0) + v
    return result
`, [["{fn}({'x': 1, 'y': 2}, {'y': 3, 'z': 1})", "{'x': 1, 'y': 5, 'z': 1}"]]),
  ]),

  E('mc', 2, ['most_common', 'top_item'], 'Dict', 'It crowns the wrong champion.', [
    V('{fn}(inv) returns the key with the LARGEST value (None if empty).', 'Compare with > not <.',
`def {fn}(inv):
    best = None
    for k in inv:
        if best is None or inv[k] < inv[best]:
            best = k
    return best
`,
`def {fn}(inv):
    best = None
    for k in inv:
        if best is None or inv[k] > inv[best]:
            best = k
    return best
`, [["{fn}({'a': 2, 'b': 9, 'c': 4})", "'b'"], ['{fn}({})', 'None']]),
    V('{fn}(inv) returns the key with the SMALLEST value (None if empty).', 'Which comparison finds the smallest?',
`def {fn}(inv):
    best = None
    for k in inv:
        if best is None or inv[k] > inv[best]:
            best = k
    return best
`,
`def {fn}(inv):
    best = None
    for k in inv:
        if best is None or inv[k] < inv[best]:
            best = k
    return best
`, [["{fn}({'a': 2, 'b': 9, 'c': 4})", "'a'"], ['{fn}({})', 'None']]),
  ]),

  E('rme', 2, ['remove_empty', 'drop_zeros'], 'Dict', 'It cleans a dict while walking through it.', [
    V('{fn}(inv) removes items whose quantity is 0 and returns the dict.', 'Never delete from a dict while looping over it: loop over list(inv).',
`def {fn}(inv):
    for k in inv:
        if inv[k] == 0:
            del inv[k]
    return inv
`,
`def {fn}(inv):
    for k in list(inv):
        if inv[k] == 0:
            del inv[k]
    return inv
`, [["{fn}({'a': 0, 'b': 2, 'c': 0})", "{'b': 2}"], ["{fn}({'a': 1})", "{'a': 1}"]]),
    V('{fn}(d) removes every key whose value is falsy (0, None, "") and returns the dict.', 'Changing a dict size during iteration raises RuntimeError.',
`def {fn}(d):
    for k in d:
        if not d[k]:
            del d[k]
    return d
`,
`def {fn}(d):
    for k in list(d):
        if not d[k]:
            del d[k]
    return d
`, [["{fn}({'a': 0, 'b': 2, 'c': None})", "{'b': 2}"], ["{fn}({'a': 1})", "{'a': 1}"]]),
  ]),

  E('lkp', 2, ['lookup', 'get_or'], 'Lookup', 'It trusts every key to exist.', [
    V('{fn}(d, key, default) returns d[key] or `default` when the key is missing.', 'd[key] raises KeyError; d.get(key, default) does not.',
`def {fn}(d, key, default):
    return d[key]
`,
`def {fn}(d, key, default):
    return d.get(key, default)
`, [["{fn}({'a': 1}, 'a', 0)", '1'], ["{fn}({'a': 1}, 'b', 7)", '7']]),
  ], { fog: true }),
];