# 0064: kin handles the Mac itself

Status: accepted
Scope: `handle.m` (in `kin-read`), `handle.vow`, `handled()` and `arranged()` in `main.vow`, the action `mac` with `do`

## Context

kin knew the Mac it runs on (ADR 0062) and could do nothing to it. Asked for dark mode it offered to change its own colour;
asked to dim the screen it explained the keyboard; asked to put two windows side by side it told the person how. Asked to
close what they were not using it asked which, with a form, and could not have done it. Most of what a person does with
macOS itself is a handful of such things.

## Decision

- **The action that reads the Mac also does things to it**, by name: dark and light, brightness, volume and mute, quitting
  and hiding apps, placing windows, the clipboard (what they copied last, and putting words there), their own Shortcuts, and
  moving files to the Trash.
- **What they ask for is the yes, when it is as easily put back.** Each says how it was before, so "put it back" works.
  Three wait for a yes: the Trash, a Shortcut (it can do anything), and quitting an app they did not name.
- **An app is asked to quit, never forced.** One with something unsaved asks them itself, and kin says it is still open.
- **Nothing is deleted.** Files go to the Trash, where Finder puts them back; never a folder every home has, and nothing
  hidden or outside the home.
- **The clipboard is read only when they ask about it**, and never what a password manager marked as secret.
- **Their Shortcuts are how kin reaches the rest** (Do Not Disturb, lights, a setting of an app): it looks at them before
  saying something cannot be done.
- **When it went as asked, kin says the words it wrote with it**, checked against what happened, with no second model call.
- **Never unasked, and never to keep a pin fresh.**

## Consequences

- Dark mode and brightness go through parts of macOS that Apple does not document. If one goes, kin says where the setting is.
- A screen of another make can only be dimmed with its own buttons; kin says which.
- Windows are moved with the control the person already gives kin to work their apps.
- A journey runs with a stand-in (`journeys/stand-in-handle.m`), so none can touch the Mac it runs on.
