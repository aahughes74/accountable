# Deals

## Deal stages

| Stage | New | Qualified | Proposal | Negotiation | Won | Lost |
|---|---|---|---|---|---|---|
| Usual probability | 10% | 25% | 50% | 75% | 100% | 0% |

New, Qualified, Proposal and Negotiation are the open stages.

- **D1.** These rules apply however the stage changes, on the board or in the edit form:
  - The deal takes the new stage's usual probability.
  - Moving to Won or Lost sets the close date to today.
  - Moving to Won makes the main contact a customer.
  - A timeline entry is added: "Moved from Proposal to Negotiation".
- **D2.** In the edit form, choosing a stage updates probability and close date on screen straight away. The user can change the close date, and the probability of an open deal, before saving. What the form shows is what is saved.
- **D3.** Probability is fixed at 100% for Won and 0% for Lost.
- **D4.** The close date of a Won or Lost deal can be edited, but can't be in the future.
- **D5.** A deal can be created as Won or Lost. Its close date defaults to today, and a Won deal's main contact becomes a customer. Creating a deal adds no stage-change entry.
- **D6.** Reopening a deal keeps its close date and its contact's status, and shows a message asking the user to check the close date, with a button that opens the edit form.
- **D7.** A deal is **late** when it is open and its close date is before today. "Today" is the same for the whole team (see Dates in `architecture.md`). Late deals show a "Late" label with an icon in the table, on the board and on their page.
