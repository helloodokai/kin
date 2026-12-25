"""The answers to effort.json's hard tasks, found by trying every possibility: python3 effort_answers.py"""
import datetime
from itertools import combinations, permutations, product

PEOPLE = ["Sam", "Ruth", "Priya", "Alex", "Tamsin"]


def row():
    return [p for p in permutations(PEOPLE) if p.index("Ruth") not in (0, 4) and p.index("Priya") == p.index("Sam") + 1
            and p.index("Tamsin") > p.index("Alex") and abs(p.index("Ruth") - p.index("Tamsin")) == 2 and p.index("Alex") != 0]


def race():
    at = lambda p, n: p.index(n) + 1
    return [p for p in permutations(PEOPLE) if at(p, "Sam") != 1 and at(p, "Ruth") < at(p, "Priya") and abs(at(p, "Alex") - at(p, "Tamsin")) > 1
            and at(p, "Tamsin") != 5 and at(p, "Priya") != 5 and at(p, "Sam") == at(p, "Alex") + 1 and at(p, "Ruth") != 1]


def sack():
    things = {"tent": (45, 60), "stove": (20, 35), "lamp": (12, 18), "boots": (38, 52), "map": (8, 9), "bag": (30, 44), "filter": (17, 27)}
    return max((sum(things[i][1] for i in c), c) for k in range(8) for c in combinations(things, k) if sum(things[i][0] for i in c) <= 100)


def ovens():
    bakes = [50, 35, 30, 25, 40, 20, 45]
    return min(max(sum(b for b, s in zip(bakes, q) if s), sum(b for b, s in zip(bakes, q) if not s)) for q in product((0, 1), repeat=7))


def route():
    d = {"HA": 7, "HB": 12, "HC": 9, "HD": 14, "AB": 6, "AC": 11, "AD": 10, "BC": 8, "BD": 5, "CD": 13}
    way = lambda a, b: d.get(a + b) or d[b + a]
    return min((sum(way(a, b) for a, b in zip(("H",) + p, p + ("H",))), p) for p in permutations("ABCD"))


def both():
    days = lambda start, gap: {start + datetime.timedelta(gap * i) for i in range(1, 60)}
    return min(days(datetime.date(2027, 1, 7), 10) & days(datetime.date(2027, 1, 7), 14))   # the bins go on 7 January too


def slot():
    busy = [(9, 10.5), (12, 13), (15, 16), (9, 9.5), (10.5, 11.5), (13, 14.5), (11.5, 12), (14, 15), (16.5, 17)]
    return [t / 4 for t in range(36, 67) if all(b <= t / 4 or a >= t / 4 + .5 for a, b in busy)]


if __name__ == "__main__":
    print("row", row())
    print("race", race())
    print("sack", sack())
    print("coins", sum(1 for a, b, c in product(range(13), range(7), range(4)) if 5 * a + 10 * b + 20 * c == 60))
    print("ovens", ovens())
    print("route", route())
    print("both", both())
    print("liar", [q for q in product((True, False), repeat=3) if q[0] == (not q[1]) and q[1] == (not q[2]) and q[2] == (not q[0] and not q[1])])
    print("tariff", {"A": 24 * (18 + 4 * 2.5), "B": 24 * 24 + 90, "C": 6 * 9 + 18 * 29 + 40, "D": 24 * (15 + 2 * 4) + 120})
    rolls = [(x, y) for x, y in product(range(1, 7), repeat=2) if x + y >= 9]
    print("dice", sum(6 in r for r in rolls), "of", len(rolls))
    print("slot", slot())
    print("letters", "strawberry preserves are rarer than raspberry".count("r"))
    print("ages", [(m, s) for m, s in product(range(20, 90), range(7, 40)) if m - 6 == 5 * (s - 6) and m + 6 == 3 * (s + 6)])
    print("sevens", sum(str(i).count("7") for i in range(1, 301)))
    print("friday13", [m for m in range(1, 13) if datetime.date(2027, m, 13).weekday() == 4])
    print("wine", round(124.40 * 1.125 / 5, 2), round(124.40 * 1.125 / 5 + 62 * 1.125 / 3, 2))
