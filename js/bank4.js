// More puzzles across every tier, so runs repeat less. See bank_util.js for the format.
import { E, V } from './bank_util.js';

export const BANK4 = [
  // ── tier 0: warm-up ──
  E('sub', 0, ['coins_left', 'change_due', 'remaining'], 'Subtraction', 'The shopkeeper gets the change backwards.', [
    V('{fn}(money, price) returns how much money is left after paying.', 'Which number do you start with?',
`def {fn}(money, price):
    return price - money
`,
`def {fn}(money, price):
    return money - price
`, [['{fn}(10, 3)', '7'], ['{fn}(5, 5)', '0'], ['{fn}(20, 1)', '19']]),
    V('{fn}(total, people) returns each share when a total is split equally. 7 split between 2 is 3.5.', '/ keeps the decimals. // throws them away.',
`def {fn}(total, people):
    return total // people
`,
`def {fn}(total, people):
    return total / people
`, [['{fn}(7, 2)', '3.5'], ['{fn}(10, 4)', '2.5'], ['{fn}(9, 3)', '3']]),
  ]),

  E('len', 0, ['how_many', 'count_items', 'bag_size'], 'Length', 'It cannot count what it is carrying.', [
    V('{fn}(items) returns how many items are in the list.', 'len() gives the number of items. Do you need to change it?',
`def {fn}(items):
    return len(items) - 1
`,
`def {fn}(items):
    return len(items)
`, [['{fn}([1, 2, 3])', '3'], ['{fn}([])', '0'], ['{fn}(["a"])', '1']]),
    V('{fn}(items) returns True if the list is empty.', 'An empty list has a length of 0.',
`def {fn}(items):
    return len(items) == 1
`,
`def {fn}(items):
    return len(items) == 0
`, [['{fn}([])', 'True'], ['{fn}([4])', 'False'], ['{fn}([1, 2])', 'False']]),
  ]),

  E('logic', 0, ['can_enter', 'gate_check', 'may_pass'], 'And/Or', 'The guard muddles "and" with "or".', [
    V('{fn}(has_key, has_torch) returns True only if the player has BOTH.', '"or" needs one of them. Which word needs both?',
`def {fn}(has_key, has_torch):
    return has_key or has_torch
`,
`def {fn}(has_key, has_torch):
    return has_key and has_torch
`, [['{fn}(True, True)', 'True'], ['{fn}(True, False)', 'False'], ['{fn}(False, False)', 'False']]),
    V('{fn}(day) returns True if day is "sat" or "sun".', 'A day cannot be both at once.',
`def {fn}(day):
    return day == "sat" and day == "sun"
`,
`def {fn}(day):
    return day == "sat" or day == "sun"
`, [['{fn}("sat")', 'True'], ['{fn}("sun")', 'True'], ['{fn}("mon")', 'False']]),
  ]),

  E('sqr', 0,['square_of', 'squared', 'by_itself'], 'Powers', 'It doubles when it should square.', [
    V('{fn}(n) returns n squared (n times n).', '** is "to the power of".',
`def {fn}(n):
    return n * 2
`,
`def {fn}(n):
    return n ** 2
`, [['{fn}(3)', '9'], ['{fn}(5)', '25'], ['{fn}(0)', '0']]),
  ]),

  // ── tier 1: loops, strings ──
  E('tally', 1, ['count_big', 'how_big', 'tall_ones'], 'Counting', 'It loses count halfway through.', [
    V('{fn}(nums) returns how many numbers are greater than 10.', 'Where should the counter start: inside the loop or before it?',
`def {fn}(nums):
    for n in nums:
        count = 0
        if n > 10:
            count += 1
    return count
`,
`def {fn}(nums):
    count = 0
    for n in nums:
        if n > 10:
            count += 1
    return count
`, [['{fn}([11, 2, 30])', '2'], ['{fn}([50, 60, 1])', '2'], ['{fn}([1, 2])', '0']]),
    V('{fn}(nums) returns True if any number in the list is negative.', 'Returning False inside the loop gives up after the first item.',
`def {fn}(nums):
    for n in nums:
        if n < 0:
            return True
        return False
`,
`def {fn}(nums):
    for n in nums:
        if n < 0:
            return True
    return False
`, [['{fn}([1, -2])', 'True'], ['{fn}([1, 2])', 'False'], ['{fn}([])', 'False']]),
  ]),

  E('init', 1, ['initials', 'monogram', 'short_name'], 'Initials', 'It carves the wrong letters into the wall.', [
    V('{fn}(name) returns the first letter of every word, in capitals: "ada lovelace" gives "AL".', 'Which position is the first letter?',
`def {fn}(name):
    return "".join(word[1] for word in name.split()).upper()
`,
`def {fn}(name):
    return "".join(word[0] for word in name.split()).upper()
`, [['{fn}("ada lovelace")', '"AL"'], ['{fn}("kofi annan")', '"KA"']]),
  ]),

  // ── tier 2: dictionaries, lists ──
  E('price', 2, ['basket_total', 'shop_total', 'bill_for'], 'Prices', 'The merchant charges for the wrong thing.', [
    V('{fn}(prices, basket) returns the total cost. prices maps item to price; basket is a list of item names.', 'You are adding the item name. Look its price up.',
`def {fn}(prices, basket):
    total = 0
    for item in basket:
        total += 1
    return total
`,
`def {fn}(prices, basket):
    total = 0
    for item in basket:
        total += prices[item]
    return total
`, [['{fn}({"bread": 3, "egg": 1}, ["bread", "egg", "egg"])', '5'], ['{fn}({"a": 10}, [])', '0']]),
  ]),

  E('inv', 2, ['flip_book', 'swap_pairs', 'mirror_map'], 'Dict flip', 'It reads the map the wrong way round.', [
    V('{fn}(d) returns a new dictionary with keys and values swapped.', 'items() gives (key, value). Which one should become the new key?',
`def {fn}(d):
    return {k: v for k, v in d.items()}
`,
`def {fn}(d):
    return {v: k for k, v in d.items()}
`, [['{fn}({"a": 1, "b": 2})', '{1: "a", 2: "b"}'], ['{fn}({})', '{}']]),
  ]),

  E('pass', 2, ['passed', 'who_passed', 'honour_roll'], 'Filtering', 'It praises the wrong students.', [
    V('{fn}(scores) returns a sorted list of names with a score of 50 or more.', 'Check the comparison and what you collect.',
`def {fn}(scores):
    return sorted(name for name, mark in scores.items() if mark > 50)
`,
`def {fn}(scores):
    return sorted(name for name, mark in scores.items() if mark >= 50)
`, [['{fn}({"Ama": 50, "Bo": 49, "Cy": 90})', '["Ama", "Cy"]'], ['{fn}({})', '[]']]),
  ]),

  // ── tier 3: classes, recursion, parsing ──
  E('clicker', 3, [''], 'Clicker', 'A clicker that forgets every click.', [
    V('Clicker().click() adds one and returns the new count.', 'count on its own is a new local name. The object keeps self.count.',
`class Clicker:
    def __init__(self):
        self.count = 0

    def click(self):
        count = self.count + 1
        return count
`,
`class Clicker:
    def __init__(self):
        self.count = 0

    def click(self):
        self.count = self.count + 1
        return self.count
`, [['(c.click(), c.click())', '(1, 2)', { setup: 'c = Clicker()' }], ['Clicker().click()', '1']]),
  ]),

  E('digits', 3, ['digit_sum', 'add_digits', 'rune_total'], 'Recursion', 'It loses a digit on every step down.', [
    V('{fn}(n) returns the sum of the digits of a non-negative number, using recursion.', 'n // 10 drops the last digit. How do you keep it?',
`def {fn}(n):
    if n < 10:
        return n
    return {fn}(n // 10)
`,
`def {fn}(n):
    if n < 10:
        return n
    return n % 10 + {fn}(n // 10)
`, [['{fn}(123)', '6'], ['{fn}(9)', '9'], ['{fn}(1001)', '2']]),
  ]),

  E('time', 3, ['to_seconds', 'clock_value', 'parse_time'], 'Time', 'Its hourglass has the wrong number of grains.', [
    V('{fn}(text) turns "m:ss" into a number of seconds. "2:05" is 125.', 'How many seconds are in a minute?',
`def {fn}(text):
    minutes, seconds = text.split(":")
    return int(minutes) * 100 + int(seconds)
`,
`def {fn}(text):
    minutes, seconds = text.split(":")
    return int(minutes) * 60 + int(seconds)
`, [['{fn}("2:05")', '125'], ['{fn}("0:59")', '59'], ['{fn}("10:00")', '600']]),
  ]),

  // ── tier 4: slicing, errors ──
  E('page', 4, ['get_page', 'page_of', 'leaf_of_book'], 'Paging', 'The librarian opens the wrong page.', [
    V('{fn}(items, page, size) returns one page of items. Page 1 is the first.', 'Page 1 should start at index 0.',
`def {fn}(items, page, size):
    start = page * size
    return items[start:start + size]
`,
`def {fn}(items, page, size):
    start = (page - 1) * size
    return items[start:start + size]
`, [['{fn}([1, 2, 3, 4, 5], 1, 2)', '[1, 2]'], ['{fn}([1, 2, 3, 4, 5], 3, 2)', '[5]']]),
  ]),

  E('key', 4, ['read_key', 'read_value', 'fetch_rune'], 'KeyError', 'It guards against the wrong danger.', [
    V('{fn}(d, key) returns d[key], or "missing" if the key is not there.', 'Which error does a dictionary raise for an unknown key?',
`def {fn}(d, key):
    try:
        return d[key]
    except IndexError:
        return "missing"
`,
`def {fn}(d, key):
    try:
        return d[key]
    except KeyError:
        return "missing"
`, [['{fn}({"a": 1}, "a")', '1'], ['{fn}({"a": 1}, "z")', '"missing"']]),
  ]),

  // ── tier 5: generators, algorithms ──
  E('evens', 5, ['even_stream', 'every_other', 'pair_river'], 'Generator', 'Its river of numbers runs dry after one drop.', [
    V('{fn}(n) yields the even numbers 0, 2, 4 ... below n.', 'return ends a generator. yield pauses it.',
`def {fn}(n):
    for i in range(0, n, 2):
        yield i
        return
`,
`def {fn}(n):
    for i in range(0, n, 2):
        yield i
`, [['list({fn}(7))', '[0, 2, 4, 6]'], ['list({fn}(1))', '[0]'], ['list({fn}(0))', '[]']]),
  ]),

  E('second', 5, ['runner_up', 'second_best', 'silver_of'], 'Ranking', 'It hands silver to the champion.', [
    V('{fn}(nums) returns the second largest DIFFERENT number.', 'What if the largest appears twice?',
`def {fn}(nums):
    return sorted(nums)[-2]
`,
`def {fn}(nums):
    return sorted(set(nums))[-2]
`, [['{fn}([1, 5, 5, 3])', '3'], ['{fn}([9, 2, 4])', '4'], ['{fn}([7, 7, 1])', '1']]),
  ]),
];
