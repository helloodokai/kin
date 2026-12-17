# 0010: Abilities kin grows for itself, in Vow

Status: accepted (answers the open question in SPEC section 10)
Scope: the `grow` and `use` actions, `ability.vow`, `abilities/`

## Context

kin could only reach the world through a fixed set of doors: search, fetch, read, put, make. It could
talk about a calendar, but not read one, add up a year of bank lines, or watch a page for a change.
The spec left open whether a reusable step is data calling the doors or compiled Vow code. Creed
showed the second works: a model writes a small Vow program, the compiler proves what it can touch, and
it runs as its own program.

## Decision

- When no door or ability covers a request, the model MAY **grow** an ability: a Vow file with one
  `pub fn` named after it, a comment saying what it does, and its effects in the header.
- It is compiled against the ability policy (`abilities/NAME/vow.policy`): network, kept keys and the
  clock only. It MUST name the hosts it talks to (`uses Net("www.googleapis.com")`); one with open network
  access, files, programs or C is refused, with the compiler's reason, and the model may try again.
- kin MUST NOT run the compiler or the abilities itself: its OS sandbox cannot, and should not, read
  the toolchain. `grow.sh`, which `kin.sh` starts beside kin, does both. kin writes the source (and later
  each call's arguments) under `abilities/NAME/`; the helper checks, reviews and builds it as an MCP
  program, and runs a call by starting that program, which sandboxes itself from its own policy. kin's
  own policy gains only the `abilities` folder.
- kin asks the person once, in one plain sentence made from the review card: what it does (the
  ability's own comment) and who it talks to, as they name it ("It only talks to Google, using the
  sign-in you gave me."), then "Keep it?". Nothing about code, compilers or hosts reaches the screen;
  the compiler's reasons go only to the model. Not now leaves it unkept.
- A kept ability is a door like any other: the model calls it with **use** and its input. A sign-in's
  token it sends is renewed and the call tried once more when it answers with a 401.
- Abilities are kin's own bookkeeping (`ability` documents): never shown as documents. A refused or
  unkept one does not stay.

## Consequences

- kin can do things no page or door could, each one proven to reach only what its card says.
- The model needs enough Vow to write a small function; compiler errors come back as the next step's
  input, as in Creed.
- kin itself gains no new power beyond one folder; the helper is trusted code that ships with kin. It
  needs `vowc` on the Mac (`VOWC`), a packaging question for later.
- First run (gpt-6.2-sol): asked to count England and Wales bank holidays by year, kin had counted by
  hand and estimated two years; with the rule "never count or estimate what data could tell you
  exactly: grow", it grew `count_bank_holidays` on the first try, used it and showed a table.
- Not yet: abilities that reach Mac data (Calendar, Contacts, Photos) need Vow bindings that a policy
  can narrow; abilities that run on their own and speak up when something changes; fading abilities
  that go unused (the evolution in SPEC section 10).
