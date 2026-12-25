"""The four long problems of effort_code.py: what each asks, a solution of our own, and the hidden cases it is marked on."""
import calendar, datetime, random, re

REGEX = '''Write a Python function `matches(pattern: str, text: str) -> bool` that says whether the WHOLE text matches the pattern. Do not import re, regex, fnmatch or any other matching library.
Support, with the meaning they have in Python's re module (ASCII text, no flags):
- literal characters, and `.` for any character except a newline
- character classes `[abc]`, ranges `[a-z0-9]`, negated `[^...]`; inside a class the escapes \\\\d \\\\w \\\\s and an escaped punctuation character also work, and a `-` first or last is itself
- escapes \\\\d \\\\D \\\\w \\\\W \\\\s \\\\S, and a backslash before any punctuation character for that character
- `|`, groups `( )` and `(?: )`, either of which may be empty or have empty alternatives
- `*`, `+`, `?`, `{m}`, `{m,}`, `{m,n}`, and their lazy forms with a `?` after them
- the zero-width `^`, `$` (at the end, or just before a newline that ends the text), `\\\\b`, `\\\\B`, lookahead `(?=...)` and `(?!...)`
There are no backreferences. It must not blow up: `(a*)*b` or `(a|aa)+$` against thousands of characters must answer in about a second.'''.replace("\\\\", "\\")

SHEET = '''Write a Python function `evaluate(cells: dict[str, str]) -> dict[str, object]` that works out a small spreadsheet. Keys are names such as "A1" or "AB12" (capitals). Return the value of every cell given.
A cell whose text starts with "=" is a formula. Any other text is a number if float() of it would work and it is only digits, one optional leading "-" and one optional "."; otherwise it is that text. Values are float, str or bool. A cell that is not given is empty.
Formulas have numbers (12, 1.5), text in double quotes ("" inside it is one quote), TRUE, FALSE, cell names, brackets, spaces anywhere between parts, and these operators, tightest first:
 1. unary - and + (so -2^2 is 4)    2. postfix % (divides by 100)    3. ^, from the LEFT (2^3^2 is 64)
 4. * and /    5. + and -    6. & (joins text)    7. = <> < <= > >= , from the left
An operand of ^ * / + - may itself start with unary signs: 2^-1 is 0.5 and 3*-2 is -6.
Arithmetic: TRUE is 1, FALSE is 0, empty is 0, text that is a number by the rule above is that number, other text is #VALUE!. Dividing by zero is #DIV/0!. 0^0, a zero to a negative power, a complex result or an overflow is #NUM!.
Joining: empty is "", TRUE and FALSE are "TRUE" and "FALSE", a whole number has no ".0" (3.0 is "3"), any other number is repr() of the float.
Comparing: numbers by size, texts without regard to case, FALSE before TRUE; of different kinds, any number < any text < any bool. Empty compares as 0 with a number or another empty, as "" with text, as FALSE with a bool.
Functions: SUM, MIN, MAX, COUNT, AVERAGE take one or more arguments, each a range (A1:B3, its corners in any order) or an expression. From a range, or an argument that is just a cell name, only numbers count: text, bools and empties are passed over. Any other expression counts as arithmetic would take it. SUM, MIN and MAX of nothing are 0, COUNT gives how many numbers there were, AVERAGE of nothing is #DIV/0!. IF(test, a, b) takes the test as arithmetic would (not 0 is true) and works out only the side it needs.
Errors are the texts "#VALUE!", "#DIV/0!", "#NUM!", "#NAME?", "#CYCLE!", "#ERROR!". An error in anything used is the result, the leftmost first (both sides of an operator are worked out, left then right; within a range, row by row). A function not listed is #NAME? and its arguments are not worked out. COUNT passes errors on too.
A formula that cannot be read is "#ERROR!" (also a range outside those five functions, or IF without three arguments) and refers to nothing. A cell is "#CYCLE!" when it is on a loop of references or depends on one, counting every reference in the formula, used or not, ranges and the arguments of unknown functions included.
A formula that is just an empty cell gives 0.0. Function names, TRUE and FALSE and cell names in formulas may be in any case. Numbers are always returned as float.'''

RULE = '''Write a Python function `expand(start: str, rule: dict, limit: int) -> list[str]` that gives the dates of a repeating event, as ISO dates in order, at most `limit` of them and none after 2100-12-31.
rule has "freq" ("daily", "weekly", "monthly" or "yearly") and may have: "interval" (default 1), "count", "until" (an ISO date, included), "byday" (such as ["MO", "WE"], or with a number as in ["-1FR", "2TU"] for monthly and yearly), "bymonthday" (1 to 31, or -1 to -31 counted from the end of the month), "bymonth" (1 to 12), "bysetpos" (positions, 1 for the first, -1 for the last).
How it works:
- A period is a day, a week from Monday, a month or a year, by freq. The first is the one start falls in, then every interval-th one after it. Periods are counted whether or not they hold any date.
- The candidates of a period are its days that pass every filter given: bymonth, bymonthday and byday (any one entry of a filter is enough to pass that filter).
- When neither byday nor bymonthday is given: weekly takes start's weekday; monthly takes start's day of the month; yearly takes start's day of the month in start's month, or in each month of bymonth when that is given. A month without that day has no date.
- A byday with a number is that weekday counted within the month when freq is monthly or bymonth is given, and within the whole year otherwise. One without a number is every such weekday. Both kinds may be mixed.
- bysetpos then keeps only those positions among the period's candidates in date order, each date once. This is done before dates earlier than start are dropped.
- start itself is only in the result when it fits the rule. count counts the dates from start on.
It must be quick: a yearly rule with a wide interval, or one that never gives a date, must answer in under a second.'''

GRAPH = '''Write a Python function `answers(n: int, ops: list) -> list[int]` for an undirected graph on vertices 0 to n-1 that starts with no edges. ops is a list of tuples or lists, done in order:
- ("+", u, v) adds an edge. Edges may be repeated, and each copy counts; u may equal v.
- ("-", u, v) removes one copy of the edge between u and v (given in either order). It is always there.
- ("?",) asks how many connected components are bipartite, with a vertex on its own counting as one, and a component with an edge from a vertex to itself not being bipartite.
Return the answers to the questions in order. n and the number of ops go up to 20000, with adds, removes and questions mixed in any way, and it must finish in about ten seconds in plain Python with no other packages.'''


# ---- our own solutions, which say what is right ----

class Pattern:
    """each part gives every place it can end from a place it starts, so nothing is tried twice"""
    def __init__(self, p):
        self.p, self.i = p, 0
        self.tree = self.either()

    def either(self):
        ways = [self.run()]
        while self.i < len(self.p) and self.p[self.i] == "|":
            self.i += 1
            ways.append(self.run())
        return ("or", ways)

    def run(self):
        parts = []
        while self.i < len(self.p) and self.p[self.i] not in "|)":
            part = self.atom()
            m = re.compile(r"(?:([*+?])|\{(\d+)(,?)(\d*)\})\??").match(self.p, self.i)
            if m:
                self.i = m.end()
                low, high = {"*": (0, None), "+": (1, None), "?": (0, 1)}[m[1]] if m[1] else (int(m[2]), int(m[4]) if m[4] else None if m[3] else int(m[2]))
                part = ("many", part, low, high)
            parts.append(part)
        return ("run", parts)

    def atom(self):
        p, c = self.p, self.p[self.i]
        if c == "(":
            kind = next((k for k in ("(?:", "(?=", "(?!") if p.startswith(k, self.i)), "(")
            self.i += len(kind)
            inner = self.either()
            self.i += 1
            return ("look", inner, kind == "(?=") if kind in ("(?=", "(?!") else inner
        if c == "[":
            end = self.i + 1 + (p[self.i + 1] == "^")
            end += p[end] == "]"     # a ] that comes first is itself
            while p[end] != "]":
                end += 2 if p[end] == "\\" else 1
            one, self.i = p[self.i:end + 1], end + 1
            return ("one", one)
        self.i += 2 if c == "\\" else 1
        both = p[self.i - 2:self.i]
        return ("at", both) if c == "\\" and both[1] in "bB" else ("one", both) if c == "\\" else ("at", c) if c in "^$" else ("one", c if c == "." else re.escape(c))


def matches(pattern, text):
    fits, seen, n = {}, {}, len(text)
    word = lambda i: 0 <= i < n and (text[i].isalnum() or text[i] == "_")

    def ends(node, i):
        key = (id(node), i)
        if key not in seen:
            seen[key] = frozenset(work(node, i))
        return seen[key]

    def work(node, i):
        kind = node[0]
        if kind == "one":
            if i < n and (node[1], text[i]) not in fits:
                fits[node[1], text[i]] = bool(re.fullmatch(node[1], text[i]))
            return {i + 1} if i < n and fits[node[1], text[i]] else set()
        if kind == "at":
            edge = word(i - 1) != word(i)
            return {i} if {"^": i == 0, "$": i == n or (i == n - 1 and text[i] == "\n"), "\\b": edge, "\\B": not edge}[node[1]] else set()
        if kind == "or":
            return set().union(*(ends(w, i) for w in node[1]))
        if kind == "run":
            at = {i}
            for part in node[1]:
                at = set().union(*(ends(part, j) for j in at))
            return at
        if kind == "look":
            return {i} if bool(ends(node[1], i)) == node[2] else set()
        _, part, low, high = node
        at = {i}
        for _ in range(low):
            at = set().union(*(ends(part, j) for j in at))
        got, new, k = set(at), at, low
        while new and (high is None or k < high):
            new = set().union(*(ends(part, j) for j in new)) - got
            got |= new
            k += 1
        return got
    return n in ends(Pattern(pattern).tree, 0)


class Bad(Exception):
    pass


NUMBER = re.compile(r"-?(\d+\.?\d*|\.\d+)", re.A)
PART = re.compile(r'\s*(?:(?P<num>\d+\.?\d*|\.\d+)|(?P<text>"(?:[^"]|"")*")|(?P<name>[A-Za-z]+\d*)|(?P<op><>|<=|>=|[-+*/^&=<>%(),:]))')
CELL = re.compile(r"[A-Z]+[1-9]\d*")
LISTS = ("SUM", "MIN", "MAX", "COUNT", "AVERAGE")


def read_formula(s):
    parts, i = [], 0
    s = s.rstrip()
    while i < len(s):
        m = PART.match(s, i)
        if not m:
            raise Bad
        parts.append((m.lastgroup, m[m.lastgroup]))
        i = m.end()
    parts.append(("end", ""))
    at = [0]

    def peek():
        return parts[at[0]][1] if parts[at[0]][0] == "op" else ""

    def take(op):
        if peek() != op:
            raise Bad
        at[0] += 1

    def level(ops, below):
        def go():
            left = below()
            while peek() and peek() in ops:
                op = peek()
                at[0] += 1
                left = ("op", op, left, below())
            return left
        return go

    def signed():
        if peek() and peek() in "+-":
            op = peek()
            at[0] += 1
            return ("sign", op, signed())
        return atom()

    def percent():
        v = signed()
        while peek() == "%":
            at[0] += 1
            v = ("op", "/", v, ("num", 100.0))
        return v

    def atom():
        kind, t = parts[at[0]]
        at[0] += 1
        if kind == "num":
            return ("num", float(t))
        if kind == "text":
            return ("text", t[1:-1].replace('""', '"'))
        if (kind, t) == ("op", "("):
            v = whole()
            take(")")
            return v
        if kind != "name":
            raise Bad
        t = t.upper()
        if peek() == "(":
            at[0] += 1
            args = []
            if peek() != ")":
                args.append(argument(t))
                while peek() == ",":
                    at[0] += 1
                    args.append(argument(t))
            take(")")
            if (t == "IF" and len(args) != 3) or (t in LISTS and not args):
                raise Bad
            return ("call", t, args)
        if t in ("TRUE", "FALSE"):
            return ("bool", t == "TRUE")
        if not CELL.fullmatch(t):
            raise Bad
        return ("cell", t)

    def argument(name):
        a, b, c = (parts + [("end", "")] * 3)[at[0]:at[0] + 3]
        if a[0] == "name" and b == ("op", ":") and c[0] == "name" and CELL.fullmatch(a[1].upper()) and CELL.fullmatch(c[1].upper()):
            if name not in LISTS:
                raise Bad
            at[0] += 3
            return ("range", a[1].upper(), c[1].upper())
        return whole()

    whole = percent
    for ops in (("^",), ("*", "/"), ("+", "-"), ("&",), ("=", "<>", "<", "<=", ">", ">=")):
        whole = level(ops, whole)
    top = whole
    v = top()
    if parts[at[0]][0] != "end":
        raise Bad
    return v


def corners(a, b):
    split = lambda c: re.fullmatch(r"([A-Z]+)(\d+)", c).groups()
    col = lambda t: sum((ord(ch) - 64) * 26 ** i for i, ch in enumerate(reversed(t)))
    def letters(n):
        return "" if n == 0 else letters((n - 1) // 26) + chr(65 + (n - 1) % 26)
    (c1, r1), (c2, r2) = split(a), split(b)
    cols, rows = sorted((col(c1), col(c2))), sorted((int(r1), int(r2)))
    return [f"{letters(c)}{r}" for r in range(rows[0], rows[1] + 1) for c in range(cols[0], cols[1] + 1)]


class Wrong(Exception):
    pass


def evaluate(cells):
    trees, out = {}, {}
    for k, s in cells.items():
        if s.startswith("="):
            try:
                trees[k] = read_formula(s[1:])
            except Bad:
                out[k] = "#ERROR!"
        else:
            out[k] = float(s) if NUMBER.fullmatch(s) else s

    def refs(t):
        if t[0] == "cell":
            return {t[1]}
        if t[0] == "range":
            return set(corners(t[1], t[2]))
        return set().union(*(refs(x) for part in t[1:] for x in (part if isinstance(part, list) else [part]) if isinstance(x, tuple)))
    needs = {k: {r for r in refs(t) if r in trees} for k, t in trees.items()}
    free, more = set(), True
    order = []
    while more:
        now = [k for k in needs if k not in free and needs[k] <= free]
        free |= set(now)
        order += now
        more = bool(now)
    errors = {"#VALUE!", "#DIV/0!", "#NUM!", "#NAME?", "#CYCLE!", "#ERROR!"}
    bad = {k for k in out if out[k] == "#ERROR!" and cells[k].startswith("=")} | (set(trees) - free)
    out.update({k: "#CYCLE!" for k in set(trees) - free})

    def cell(k):
        v = out.get(k)
        if k in bad:
            raise Wrong(v)
        return v

    def num(v):
        if v is None:
            return 0.0
        if isinstance(v, str):
            if not NUMBER.fullmatch(v):
                raise Wrong("#VALUE!")
        return float(v)

    def joined(v):
        return "" if v is None else str(v).upper() if isinstance(v, bool) else v if isinstance(v, str) else str(int(v)) if v == int(v) else repr(v)

    def rank(v, other):
        if v is None:
            v = "" if isinstance(other, str) else False if isinstance(other, bool) else 0.0
        return (2, v) if isinstance(v, bool) else (1, v.lower()) if isinstance(v, str) else (0, v)

    def work(t):
        kind = t[0]
        if kind in ("num", "text", "bool"):
            return t[1]
        if kind == "cell":
            return cell(t[1])
        if kind == "sign":
            v = num(work(t[2]))
            return -v if t[1] == "-" else v
        if kind == "call":
            if t[1] == "IF":
                return work(t[2][1] if num(work(t[2][0])) else t[2][2])
            if t[1] not in LISTS:
                raise Wrong("#NAME?")
            got = []
            for a in t[2]:
                if a[0] in ("range", "cell"):
                    got += [v for v in map(cell, corners(a[1], a[2]) if a[0] == "range" else [a[1]]) if isinstance(v, float)]
                else:
                    got.append(num(work(a)))
            if t[1] == "AVERAGE" and not got:
                raise Wrong("#DIV/0!")
            return float({"SUM": sum, "MIN": lambda g: min(g, default=0), "MAX": lambda g: max(g, default=0), "COUNT": len, "AVERAGE": lambda g: sum(g) / len(g)}[t[1]](got))
        _, op, a, b = t
        a, b = work(a), work(b)
        if op == "&":
            return joined(a) + joined(b)
        if op in ("=", "<>", "<", "<=", ">", ">="):
            x, y = rank(a, b), rank(b, a)
            return {"=": x == y, "<>": x != y, "<": x < y, "<=": x <= y, ">": x > y, ">=": x >= y}[op]
        a, b = num(a), num(b)
        if op == "/":
            if b == 0:
                raise Wrong("#DIV/0!")
            return a / b
        if op == "^":
            try:
                v = a ** b if a or b > 0 else None
            except OverflowError:
                v = None
            if v is None or isinstance(v, complex):
                raise Wrong("#NUM!")
            return v
        return a * b if op == "*" else a + b if op == "+" else a - b

    for k in order:
        try:
            v = work(trees[k])
            out[k] = 0.0 if v is None else v
        except Wrong as e:
            out[k] = str(e)
            bad.add(k)
    return {k: out[k] for k in cells}


DAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]


def expand(start, rule, limit):
    first, last = datetime.date.fromisoformat(start), datetime.date(2100, 12, 31)
    if "until" in rule:
        last = min(last, datetime.date.fromisoformat(rule["until"]))
    freq, step, out, k = rule["freq"], rule.get("interval", 1), [], 0
    limit = min(limit, rule.get("count", limit))
    day = datetime.timedelta(1)
    while len(out) < limit:
        try:
            if freq in ("daily", "weekly"):
                a = first + k * step * day if freq == "daily" else first - first.weekday() * day + 7 * k * step * day
                days = [a] if freq == "daily" else [a + i * day for i in range(7)]
            elif freq == "monthly":
                y, m = divmod(first.year * 12 + first.month - 1 + k * step, 12)
                days = [datetime.date(y, m + 1, d + 1) for d in range(calendar.monthrange(y, m + 1)[1])]
            else:
                a = datetime.date(first.year + k * step, 1, 1)
                days = [a + i * day for i in range(366 if calendar.isleap(a.year) else 365)]
        except (OverflowError, ValueError, calendar.IllegalMonthError):
            break
        if days[0] > last:
            break
        got = [d for d in days if fits(d, first, rule, freq)]
        if "bysetpos" in rule:
            got = sorted({got[p - 1 if p > 0 else p] for p in rule["bysetpos"] if abs(p) <= len(got)})
        out += [d.isoformat() for d in got if first <= d <= last]
        k += 1
    return out[:limit]


def fits(d, first, rule, freq):
    month = calendar.monthrange(d.year, d.month)[1]
    if "bymonth" in rule and d.month not in rule["bymonth"]:
        return False
    if "bymonthday" in rule and d.day not in rule["bymonthday"] and d.day - month - 1 not in rule["bymonthday"]:
        return False
    if "byday" in rule:
        by_month = freq == "monthly" or "bymonth" in rule
        at, size = (d.day, month) if by_month else (d.timetuple().tm_yday, 366 if calendar.isleap(d.year) else 365)
        names = {DAYS[d.weekday()], f"{(at - 1) // 7 + 1}{DAYS[d.weekday()]}", f"-{(size - at) // 7 + 1}{DAYS[d.weekday()]}"}
        return bool(names & set(rule["byday"]))
    if "bymonthday" in rule or freq == "daily":
        return True
    if freq == "weekly":
        return d.weekday() == first.weekday()
    return d.day == first.day and (freq == "monthly" or "bymonth" in rule or d.month == first.month)


def answers(n, ops):
    """each edge is put on the stretches of time it lives through, and undone on the way back"""
    live, spans, asks = {}, [], [i for i, o in enumerate(ops) if o[0] == "?"]
    for i, o in enumerate(ops):
        if o[0] != "?":
            key = (min(o[1:]), max(o[1:]))
            if o[0] == "+":
                live.setdefault(key, []).append(i)
            else:
                spans.append((live[key].pop(), i, key))
    spans += [(i, len(ops), key) for key, v in live.items() for i in v]
    size = 1
    while size < max(1, len(ops)):
        size *= 2
    tree = [[] for _ in range(2 * size)]
    for a, b, key in spans:
        a, b = a + size, b + size
        while a < b:
            if a & 1:
                tree[a].append(key); a += 1
            if b & 1:
                b -= 1; tree[b].append(key)
            a, b = a // 2, b // 2
    up, side, big, odd = list(range(n)), [0] * n, [1] * n, [False] * n
    out, good, stack, undo = {}, n, [(1, False)], []
    while stack:
        node, back = stack.pop()
        if back:
            for c, r, was, count in reversed(undo.pop()):
                if c != r:
                    big[r] -= big[c]; up[c] = c; side[c] = 0
                odd[r], good = was, count
            continue
        done = []
        for u, v in tree[node]:
            a = b = 0
            while up[u] != u:
                a ^= side[u]; u = up[u]
            while up[v] != v:
                b ^= side[v]; v = up[v]
            if u == v:
                if a == b and not odd[u]:
                    done.append((u, u, False, good)); odd[u] = True; good -= 1
                continue
            if big[u] > big[v]:
                u, v = v, u
            done.append((u, v, odd[v], good))
            good -= (not odd[u]) + (not odd[v]) - (not (odd[u] or odd[v]))
            up[u], side[u], big[v], odd[v] = v, a ^ b ^ 1, big[v] + big[u], odd[u] or odd[v]
        undo.append(done)
        stack.append((node, True))
        if node >= size:
            out[node - size] = good
        else:
            stack += [(2 * node + 1, False), (2 * node, False)]
    return [out[i] for i in asks]


# ---- the hidden cases ----

def regex_cases(r):
    def make(depth):
        if depth == 0 or r.random() < .3:
            return r.choice(["a", "b", "c", ".", "[ab]", "[^a]", r"\d", r"\w", "[a-c1]", r"\.", "1", "[-a]", r"[\d-]", r"\s", r"\W", "[]a]", "[a^]"])
        k = r.random()
        if k < .35:
            return make(depth - 1) + make(depth - 1)
        if k < .55:
            return f"({make(depth - 1)}|{r.choice([make(depth - 1), ''])})"
        if k < .85:
            return f"({r.choice(['', '?:'])}{make(depth - 1)}){r.choice(['*', '+', '?', '{2}', '{1,3}', '{2,}', '*?', '{0,2}?'])}"
        return r.choice([f"(?={make(depth - 1)})", f"(?!{make(depth - 1)})", r"\b", r"\B", "^", "$"]) + make(depth - 1)
    cases = []
    while len(cases) < 240:
        p, t = make(4), "".join(r.choice("aaabbc1. -\n") for _ in range(r.randint(0, 7)))
        right = matches(p, t)
        # most guesses do not match, so as many that do are kept; and only where Python's own re says the same
        if bool(re.fullmatch(p, t)) == right and right == (len(cases) % 2 == 0):
            cases.append(([p, t], right))
    slow = [("(a*)*b", "a" * 3000, False), ("(a|aa)+$", "a" * 3000 + "c", False), ("(a|a)*", "a" * 3000, True), ("(.*)(.*)(.*)x", "a" * 300, False), ("(a?){30}a{30}", "a" * 30, True),
            ("(?:(?:a|b)*c)*", "ab" * 1000 + "c", True), ("((a|b)*?c?)*d", "abc" * 700, False), ("", "", True), ("()", "", True), ("(|a)+", "aaa", True), ("(?!.*b)a*", "aaab", False), ("a{0}", "", True), ("a$\n", "a\n", True), (r"[\]\\]+", "]\\", True), (r"\{a\}", "{a}", True)]
    return cases + [([p, t], w) for p, t, w in slow]


def sheet_cases(r):
    names = [f"{c}{n}" for c in "ABC" for n in (1, 2, 3)] + ["AA1"]

    def make(depth):
        if depth == 0 or r.random() < .25:
            return r.choice(["1", "2", "3", "0", "1.5", "10", '"x"', '"3"', '"a""b"', "TRUE", "false", *names, *names, "a1"])
        k = r.random()
        if k < .6:
            sub = [make(depth - 1), make(depth - 1)]
            return r.choice(["{}+{}", "{}-{}", "{}*{}", "{}/{}", "{}^{}", "{} & {}", "{}={}", "{}<{}", "{}>={}", "{}<>{}", "({}+{})", "({}-{})", "({}>{})"]).format(*sub)
        if k < .75:
            return r.choice(["-{}", "{}%", "-({})", "+{}", "2^-{}", "--{}"]).format(make(depth - 1))
        if k < .9:
            args = [r.choice([make(depth - 1), "A1:B3", "C3:A2", "b2:b2", r.choice(names)]) for _ in range(r.randint(1, 3))]
            return f"{r.choice([*LISTS, 'sum', 'Sum'])}({', '.join(args)})"
        return f"IF({make(depth - 1)},{make(depth - 1)},{make(depth - 1)})"
    cases = []
    for _ in range(200):
        cells = {}
        for n in r.sample(names, r.randint(4, 9)):
            cells[n] = "=" + make(3) if r.random() < .4 else r.choice(["1", "2", "-3", "4.5", "0", "x", "Hello", "7", "10", "y", "1e5", "12 "])
        cases.append(([cells], evaluate(cells)))
    fixed = [{"A1": "=-2^2", "A2": "=2^3^2", "A3": "=2^-1", "B1": "=50%", "B2": "=1-2-3", "B3": "=2^50%", "C1": "=-2%"}, {"A1": "=A2", "A2": "=A3+1", "A3": "=IF(TRUE,1,A1)", "B1": "=A1", "B2": "5"},
             {"A1": "=FOO(1/0)", "A2": "=FOO(A2)", "A3": "=1/0+FOO(1)"}, {"A1": "=(1", "A2": "=A1+1", "A3": "=A1:A2", "B1": "=IF(1,2)", "B2": "=", "B3": "=SUM()"},
             {"A1": "TRUE", "A2": "=A1", "A3": "=SUM(A1,TRUE)", "B1": "=TRUE", "B2": "=SUM(B1,B1+1)", "B3": '="TRUE"=B1'}, {"A1": '=Z9&"!"', "A2": "=Z9", "A3": '=Z9=""', "B1": "=Z9=0", "B2": "=Z9=FALSE", "B3": "=Z9=Z8"},
             {"A1": "=0^0", "A2": "=(-8)^(1/3)", "A3": "=10^400", "B1": "=0^-1"}, {"A1": '=1/3&""', "A2": "=3.0&4.50", "A3": '="B"="b"', "B1": '=9<"1"', "B2": '="z"<FALSE'},
             {"A1": "=COUNT(B1:B3)", "B1": "=1/0", "B2": "1", "B3": "x", "A2": "=IF(1,2,B1)", "A3": "=AVERAGE(C1:C3)"}, {f"A{i}": f"=A{i + 1}+1" if i < 400 else "1" for i in range(1, 401)}]
    return cases + [([c], evaluate(c)) for c in fixed]


def rule_cases(r):
    cases = []
    while len(cases) < 220:
        freq = r.choice(["daily", "weekly", "monthly", "monthly", "yearly", "yearly"])
        rule = {"freq": freq}
        if r.random() < .5:
            rule["interval"] = r.choice([2, 3, 4, 5])
        if r.random() < .5:
            rule["byday"] = r.sample(DAYS, r.randint(1, 3)) if freq in ("daily", "weekly") or r.random() < .4 else [f"{r.choice([1, 2, 3, 5, -1, -2, -5] + ([20, -30, 53] if freq == 'yearly' else []))}{r.choice(DAYS)}" for _ in range(r.randint(1, 2))] + r.sample(DAYS, r.choice([0, 0, 1]))
        if r.random() < .35:
            rule["bymonthday"] = r.sample([1, 13, 29, 30, 31, -1, -2, -31, 15], r.randint(1, 3))
        if r.random() < .35:
            rule["bymonth"] = r.sample(range(1, 13), r.randint(1, 3))
        if freq != "daily" and r.random() < .35:
            rule["bysetpos"] = r.sample([1, 2, 3, -1, -2, 10], r.randint(1, 2))
        if r.random() < .3:
            rule["count"] = r.randint(1, 8)
        start = datetime.date(2026, 1, 1) + datetime.timedelta(r.randint(0, 1200))
        if r.random() < .3:
            rule["until"] = (start + datetime.timedelta(r.randint(0, 900))).isoformat()
        cases.append(([start.isoformat(), rule, 12], expand(start.isoformat(), rule, 12)))
    for start, rule in [("2024-02-29", {"freq": "yearly"}), ("2026-01-31", {"freq": "monthly"}), ("2026-08-31", {"freq": "monthly", "interval": 6}), ("2026-12-31", {"freq": "weekly", "interval": 2, "byday": ["MO", "SU"]}),
                        ("2026-03-05", {"freq": "monthly", "bymonth": [2], "bymonthday": [30]}), ("2026-01-15", {"freq": "monthly", "byday": DAYS[:5], "bysetpos": [-1]}), ("2026-05-20", {"freq": "yearly", "interval": 1000}),
                        ("2026-02-13", {"freq": "monthly", "byday": ["FR"], "bymonthday": [13]}), ("2026-06-01", {"freq": "yearly", "byday": ["53TH"]}), ("2099-12-30", {"freq": "daily"})]:
        cases.append(([start, rule, 12], expand(start, rule, 12)))
    return cases


def graph_cases(r):
    def make(n, m, near):
        ops, live = [], []
        for _ in range(m):
            k = r.random()
            if k < .5 or not live and k < .8:
                u = r.randrange(n)
                v = u if r.random() < .03 else min(n - 1, max(0, u + r.randint(-near, near)))
                live.append((u, v)); ops.append(["+", u, v])
            elif k < .8:
                e = live.pop(r.randrange(len(live)))
                ops.append(["-", *(e if r.random() < .5 else e[::-1])])
            else:
                ops.append(["?"])
        return n, ops
    return [([n, ops], answers(n, ops)) for n, ops in [make(r.randint(1, 8), r.randint(0, 40), 3) for _ in range(120)] + [(3, []), (1, [["?"]])] + [make(20000, 20000, 20000), make(20000, 20000, 3), make(200, 20000, 200)]]


LONG = [{"name": "regex", "ask": REGEX, "call": "matches", "ours": matches, "cases": regex_cases, "banned": r"^\s*(import|from)\s+(re|regex|fnmatch|sre_\w+)\b|__import__|importlib"},
        {"name": "sheet", "ask": SHEET, "call": "evaluate", "ours": evaluate, "cases": sheet_cases},
        {"name": "repeats", "ask": RULE, "call": "expand", "ours": expand, "cases": rule_cases},
        {"name": "graph", "ask": GRAPH, "call": "answers", "ours": answers, "cases": graph_cases}]
