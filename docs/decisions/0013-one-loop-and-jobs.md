# 0013: kin's one loop, and work in the background as jobs

Status: accepted
Scope: `main()` and the jobs in main.vow, `jobs.vow`, `hear()` in ui/kin.js, `allow Ui` in vow.policy

## Context

ADR 0012 streamed a step's model call, but the page still asked after it every 200 ms, the model's thinking
was only seen that way, and a fetch or a search still held the app while it ran, so a quick question could wait
behind an offshoot's web work. Vow 0.29 gives an app one loop (`fn main`): the page's calls arrive as events,
model streams and background requests (`http_start`) end as events, and `page_send` tells the page unasked.

## Decision

- kin has one loop, `main`. It answers each door call as it comes (`run_call`) and hears background work.
- Everything kin waits on is a job: a step's model call (a stream), a page it fetches (`http_start`), a search
  (Ollama's API by `http_start`, or the model's own search as a stream), Commons' pictures. Each has a `job`
  document holding what it is for and what came back.
- A step that starts jobs returns at once, working, with their numbers, and keeps the action it waits on
  (`held`). The loop keeps what arrives and tells the page `{job, saying}` as an answer forms and `{job, done}`
  when it is over. When all its jobs are done the page takes the next step, which finishes the held action as
  before (`finish_work`, then `worked`).
- The page no longer polls. A job that never ends (kin closed meanwhile) is let go after three minutes and the
  step goes on, reporting no answer.
- Replaying a known recipe still fetches in one go: it needs no model and is quick.

## Consequences

- An offshoot's fetches and searches, its model calls and the person's own question all run at the same time;
  only kin's own code between them takes turns.
- The `listen` door and `heard.vow` are gone. The stream's "thinking" signal is not an event, so kin folds
  until the first words arrive rather than exactly while the model thinks.
- kin's policy allows `Ui`, for the loop to answer the page.
