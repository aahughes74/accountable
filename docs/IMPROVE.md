# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. First record the findings in docs/STATUS.md, and tell the person if an Important one is still open, from this review or an earlier one. Check the code before calling it open. Corrections and failed checks from earlier sessions are in the coding agent's session logs, if it keeps them: read every session since the change's branch was made, including commands that a hook blocked.
2. For a mistake that has happened twice, counting the reviews of earlier changes in docs/STATUS.md, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
3. Remove anything out of date, including in docs/STATUS.md under Done and Next, and in spec lines about something the person chose to leave as it is.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.
