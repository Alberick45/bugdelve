// Puzzle bank, tier 0: the warm-up floor. One idea per bug, one small fix:
// variables, maths, strings, types, return, comparisons, if/else, list index. See bank_util.js for the format.
import { E, V } from './bank_util.js';

export const BANK0 = [
  E('var', 0, ['add_numbers', 'sum_pair', 'plus'], 'Maths', 'It was born to add, but it keeps taking away.', [
    V('{fn}(a, b) returns a plus b.', 'Look at the sign between a and b. Which one adds?',
`def {fn}(a, b):
    result = a - b
    return result
`,
`def {fn}(a, b):
    result = a + b
    return result
`, [['{fn}(2, 3)', '5'], ['{fn}(10, 0)', '10'], ['{fn}(7, 8)', '15']]),
    V('{fn}(a, b) returns a times b.', 'In Python, * multiplies.',
`def {fn}(a, b):
    result = a + b
    return result
`,
`def {fn}(a, b):
    result = a * b
    return result
`, [['{fn}(4, 5)', '20'], ['{fn}(3, 0)', '0'], ['{fn}(6, 6)', '36']]),
  ]),

  E('area', 0, ['rectangle_area', 'floor_space', 'tile_count'], 'Area', 'It measures rooms and always gets them wrong.', [
    V('{fn}(width, height) returns the area of a rectangle (width times height).', 'Area means multiply, not add.',
`def {fn}(width, height):
    area = width + height
    return area
`,
`def {fn}(width, height):
    area = width * height
    return area
`, [['{fn}(3, 4)', '12'], ['{fn}(5, 5)', '25'], ['{fn}(1, 9)', '9']]),
    V('{fn}(width, height) returns the distance all the way around a rectangle.', 'A rectangle has two widths and two heights.',
`def {fn}(width, height):
    return width + height
`,
`def {fn}(width, height):
    return 2 * (width + height)
`, [['{fn}(3, 4)', '14'], ['{fn}(5, 5)', '20'], ['{fn}(1, 9)', '20']]),
  ]),

  E('greet', 0, ['greet', 'welcome', 'say_hello'], 'Strings', 'It greets travellers but gets the words wrong.', [
    V('{fn}(name) returns "Hello " followed by the name, with a space between them.', 'A space inside the quotes is part of the string.',
`def {fn}(name):
    return "Hello" + name
`,
`def {fn}(name):
    return "Hello " + name
`, [['{fn}("Ada")', '"Hello Ada"'], ['{fn}("Kofi")', '"Hello Kofi"']]),
    V('{fn}(name) returns the name followed by "!".', 'The quotes make "name" plain text. Without quotes it is the variable.',
`def {fn}(name):
    return "name" + "!"
`,
`def {fn}(name):
    return name + "!"
`, [['{fn}("Ada")', '"Ada!"'], ['{fn}("go")', '"go!"']]),
  ]),

  E('typ', 0, ['next_number', 'one_more', 'level_up'], 'Types', 'It mixes up words and numbers.', [
    V('{fn}(text) receives a number written as a string, such as "9", and returns that number plus 1.', 'int("9") turns the text into the number 9.',
`def {fn}(text):
    return text + 1
`,
`def {fn}(text):
    return int(text) + 1
`, [['{fn}("9")', '10'], ['{fn}("0")', '1'], ['{fn}("41")', '42']]),
    V('{fn}(n) returns the text "Level " followed by the number n.', 'str(n) turns a number into text so it can be joined.',
`def {fn}(n):
    return "Level " + n
`,
`def {fn}(n):
    return "Level " + str(n)
`, [['{fn}(1)', '"Level 1"'], ['{fn}(12)', '"Level 12"']]),
  ]),

  E('ret', 0, ['double', 'twice', 'times_two'], 'Return', 'It works the answer out, then keeps it to itself.', [
    V('{fn}(n) returns n times 2.', 'A function hands back a value with the word return.',
`def {fn}(n):
    answer = n * 2
`,
`def {fn}(n):
    answer = n * 2
    return answer
`, [['{fn}(4)', '8'], ['{fn}(0)', '0'], ['{fn}(21)', '42']]),
    V('{fn}(n) returns n times 2.', 'print shows a value on screen; return gives it back to the caller.',
`def {fn}(n):
    print(n * 2)
`,
`def {fn}(n):
    return n * 2
`, [['{fn}(4)', '8'], ['{fn}(0)', '0'], ['{fn}(21)', '42']]),
  ]),

  E('adlt', 0, ['is_adult', 'old_enough', 'may_enter'], 'Compare', 'The doorkeeper lets the wrong people in.', [
    V('{fn}(age) returns True if age is 18 or more.', '> means "greater than". Is 18 greater than 18?',
`def {fn}(age):
    return age > 18
`,
`def {fn}(age):
    return age >= 18
`, [['{fn}(18)', 'True'], ['{fn}(30)', 'True'], ['{fn}(12)', 'False']]),
    V('{fn}(age) returns True if age is under 13.', 'Which way should the arrow point for "smaller than"?',
`def {fn}(age):
    return age > 13
`,
`def {fn}(age):
    return age < 13
`, [['{fn}(8)', 'True'], ['{fn}(13)', 'False'], ['{fn}(40)', 'False']]),
  ]),

  E('pick', 0, ['bigger', 'larger_of', 'winner_score'], 'Branch', 'Ask it for the bigger one and it hands you the wrong one.', [
    V('{fn}(a, b) returns the bigger of the two numbers.', 'Read the if line aloud: when a is bigger, which one is returned?',
`def {fn}(a, b):
    if a > b:
        return b
    else:
        return a
`,
`def {fn}(a, b):
    if a > b:
        return a
    else:
        return b
`, [['{fn}(9, 2)', '9'], ['{fn}(1, 7)', '7'], ['{fn}(5, 5)', '5']]),
    V('{fn}(n) returns "yes" if n is positive, otherwise "no".', 'Positive numbers are greater than 0.',
`def {fn}(n):
    if n < 0:
        return "yes"
    else:
        return "no"
`,
`def {fn}(n):
    if n > 0:
        return "yes"
    else:
        return "no"
`, [['{fn}(5)', '"yes"'], ['{fn}(-3)', '"no"'], ['{fn}(0)', '"no"']]),
  ]),

  E('evn', 0, ['is_even', 'fair_split', 'pairs_up'], 'Remainder', 'It has odd ideas about dividing.', [
    V('{fn}(n) returns True if n is even.', 'n % 2 is the remainder after dividing by 2. What is it for an even number?',
`def {fn}(n):
    return n % 2 == 1
`,
`def {fn}(n):
    return n % 2 == 0
`, [['{fn}(4)', 'True'], ['{fn}(7)', 'False'], ['{fn}(0)', 'True']]),
    V('{fn}(n) returns True if n can be divided by 5 with nothing left over.', '% gives the remainder. / divides.',
`def {fn}(n):
    return n / 5 == 0
`,
`def {fn}(n):
    return n % 5 == 0
`, [['{fn}(10)', 'True'], ['{fn}(12)', 'False'], ['{fn}(25)', 'True']]),
  ]),

  E('idx', 0, ['first_item', 'front_of_line', 'opening_move'], 'Lists', 'It starts counting in the wrong place.', [
    V('{fn}(items) returns the first item of the list.', 'Python counts list positions from 0.',
`def {fn}(items):
    return items[1]
`,
`def {fn}(items):
    return items[0]
`, [['{fn}([5, 6, 7])', '5'], ['{fn}(["a", "b"])', '"a"']]),
    V('{fn}(items) returns the last item of the list.', 'items[-1] counts from the end.',
`def {fn}(items):
    return items[0]
`,
`def {fn}(items):
    return items[-1]
`, [['{fn}([5, 6, 7])', '7'], ['{fn}(["a", "b"])', '"b"']]),
  ]),
];
