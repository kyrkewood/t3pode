# Open asks

Open asks lists the threads that are waiting on you, grouped by project, so you
do not have to scan the sidebar to find them. Open it from the command palette
with **Open asks**. On mobile, the same list sits folded at the top of **Chats**
as "N need you"; tap it to expand.

## What counts as an ask

A thread is listed when it has stopped and needs something from you:

- **Answer** or **Approve**, when the agent asked a question or for permission.
- **Review plan**, **Guest message**, or **Failed**.
- **Finished, unread**, when a turn ended and you have not looked at it yet.

Questions come first, then older asks before newer ones. Threads you have
settled, snoozed or hidden are left out.

## Failures that hit many threads

When three or more threads stop on the same failure within half an hour, such as
a provider that stopped responding or a sign-in that expired, they are shown as one
item at the top of Open asks instead of as separate failures. The sidebar footer
also shows a notice that opens the page.

- **Resume all** sends "Continue where you left off." to each thread, a few at a
  time. Settled threads come back out of the settled shelf.
- **Dismiss** hides the item. This is remembered on this device only.

Fix the cause first, for example by signing in again, since resuming a thread
that hits the same failure just fails it again. A usage limit that has not reset
yet is left to automatic resume and is not listed. A thread whose last run failed
is never settled for inactivity, so it stays visible until you deal with it.

## Asks from scheduled tasks

A scheduled task, such as a nightly review or a weekly security sweep, starts a
thread every time it runs. Those runs get their own section, **From scheduled
tasks**, at the top of Open asks, with one card per run and each `Needs you:`
line listed on its own.

- **Go with recommendations** tells the agent to decide every ask the way it
  proposed, and to leave only the ones that still need a real decision.
- **Done** settles the thread. Undo it from the notice, or find the thread on
  the settled shelf.

A scheduled run that finishes without asking anything is not listed, so routine
"nothing new" runs never reach you. Ask the task's prompt to settle its own
thread when nothing needs you, so it leaves the thread list too. Once you reply
in the thread, it is listed like any other thread.

## Asks the agent only wrote in its reply

Agents often end a turn with a question in plain text instead of asking through
T3 Code. Open asks reads the last message of a stopped thread:

- **Needs you** is shown when the message ends with a `Needs you:` line, whether
  or not you have read it. This is exact, so the line is shown as the ask.
- **Might need you** is a guess, made only for threads you have not looked at
  yet. It appears when the last paragraph is a question, or says something like
  "let me know" or "ready for your review". It recognizes these hand-offs in
  English, German, Swedish, Spanish, French, Portuguese, Russian, Japanese,
  Chinese and Korean. It is deliberately cautious, so some asks are missed.

Choose **Not an ask** on either to remove that message from the list. This is
remembered on this device only.

## Make your agent flag asks

Open asks works without any setup. For exact results, tell your agent to end a
turn that is waiting on you with one line per ask. Add this to your
`AGENTS.md`, `CLAUDE.md`, or whichever instructions file your provider reads:

```md
When you stop and need something from me, end your final message with one line
per item, in this form and with nothing after them:

Needs you: <what you need from me>

After those, add up to three lines with the replies I am most likely to send,
written as I would type them:

Reply: <a reply I might send>
```

Write `Needs you:` and `Reply:` in English whatever language you talk to the
agent in. Only lines at the very end of the message count. A line earlier in
the message, or inside a code block, is ignored.

## Suggested replies

When the agent's last message ends with `Needs you:` lines, the composer offers
**Go with recommendations** above the message box. Each `Reply:` line becomes a
button too. Tapping one puts the text in the message box without sending it, so
you can edit it first. The buttons go away once you start typing.
