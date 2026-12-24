# 0026: Beyond the window: anything dropped on kin, kin within reach, pointing and speaking together

Status: accepted (drops built; point and speak to come; kin within reach, the presence outside the window set aside for now, 2026-12-18; its key opens the perch, 2026-12-24)
Scope: drops in ui/kin.js and `request`; a small window of kin's own outside the main one; the presence;
docs/foundation.md F7.3

## Context

kin lives in one window. It can look at the window the person was in (ADR 0015) and take a photo or file
dropped into it, and nothing more: to use it, they switch to it, type or speak, and switch back. The people at
PARC and before them (Engelbart; Kay's Dynabook; MIT's "Put-That-There" in 1980) worked toward a machine you
point at things with and talk to at the same time, with your work around you. kin can be that machine fifty
years on, with the person's own life as its objects instead of files.

## Decision

- **Anything dropped is understood.** Dropped on kin: an image or a file of words, a PDF, a scan or an Office file among them, several at once (its
  words are lifted out on this Mac by the reader); a Mail message (it arrives as
  a message file: from, to, date, subject, words); a contact (a vCard: it becomes a person); a link or some
  text. What was dropped is in focus (ADR 0046) and the request can follow by voice or line ("who is this?",
  "reply to her saying yes"). Dropped with no words, kin says in a line what it is holding and waits.
- **kin within reach.** A small presence of kin's own stays on screen outside its window while the window is
  away: a few motes in a corner, above other windows, that never take a click unless the person reaches for
  them. Things dropped on it go to kin; a key the person chooses, or their voice when talking is on, brings kin
  forward wherever they are. kin still never drives other apps (no Control).
- **Point and speak.** A request can refer by pointing: "this" with a touch on a cue, the window
  they were in (a look, as ADR 0015), or a thing dropped as they speak. Pointing and words arrive together as
  one request.
- **Order.** Drops first (inside the window, with the kinds above), then the presence outside the window.

## Consequences

- The person can hand kin their world without describing it.
- The presence outside the window is a second window, which SPEC section 12 lists as "not yet". It needs
  from the Vow desktop runtime a small window that floats above others and a key that works while kin is not in
  front. Both are checked for (Mac, Windows, Linux, per Vow's rule) before that part is built; any gap is fixed
  in Vow first.
- Mail and Contacts drops need no new permission: the person handed the thing over.
