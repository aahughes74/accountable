# Organizations, contacts and deals

## Records

An asterisk marks a required field. Text is trimmed, and a required field can't be only spaces. Each record also keeps who added it and who last changed it (A6 to A8), which the app fills in and nobody can edit.

| Record | Fields |
|---|---|
| Organization | Name*, website, industry, notes |
| Contact | Name*, email, phone, job title, organization, status* (Lead by default) |
| Deal | Name*, organization*, main contact, stage* (New by default), value* (whole US dollars, 0 to 1,000,000,000,000), probability* (0 to 100%), close date* (30 days ahead by default) |
| Activity | Type* (note, call or email), description*, when it happened* (now by default, never in the future), follow-up date, done |

- **R1.** Email must look like an email address. A website typed without `https://` has it added; only `http` and `https` addresses with a dot in the host name are accepted.
- **R2.** Industry is free text with suggestions from the industries already used.
- **R3.** Duplicate names are allowed.
- **R4.** The main contact list shows the chosen organization's contacts first, but any contact can be picked.
- **R5.** An activity belongs to a contact, a deal or both. "Done" applies only when there is a follow-up date; removing the date clears it. An activity logged on a deal is also linked to the deal's main contact at the time, so the contact keeps the history if the deal is deleted.
- **R6.** A new deal needs an organization. A deal left without one because its organization was deleted can still be edited and saved. An organization can be changed on a deal but not removed by hand.

## Tables: Organizations, Contacts and Deals

- **T1.** Each table has a search box, sortable headings, an Add button, and Edit and Delete on each row. The record's name opens its page.
- **T2.** Search ignores case and matches any text column shown. Sorting toggles between ascending and descending; blanks go last. There are 25 rows to a page.
- **T3.** Contacts has a status filter: All, Lead, Qualified, Customer, each with its count. It works together with search.
- **T4.** Search, sort and filter are kept in the web address, so going back from a record restores the table.

| Table | Columns | First sorted by |
|---|---|---|
| Organizations | Name, industry, website, contacts (count), open deals (count), open value | Name |
| Contacts | Name, organization, job title, email, phone, status | Name |
| Deals | Name, organization, main contact, stage, value, probability, close date | Close date, soonest first |

Stage sorts in pipeline order, not alphabetically.

## Record pages

- **P1.** An organization's page shows its details, contacts and deals.
- **P2.** A contact's page shows their details, a link to their organization, the deals where they are the main contact, and their timeline.
- **P3.** A deal's page shows its details, links to its organization and main contact, and its timeline.
- **P4.** Every record page has Edit and Delete.

Every record page also shows who added the record and who last changed it (A9).

## Deleting

Deleting always asks first, names the record and gives the real counts.

| Deleting | What happens to linked records |
|---|---|
| Organization | Its contacts and deals are kept, with organization left blank |
| Contact | Their deals are kept, with main contact left blank. Activities also linked to a deal are kept; the rest are deleted |
| Deal | Activities also linked to a contact are kept; the rest are deleted. Its stage history is deleted, and it no longer counts in the dashboard's figures |
| Activity | Nothing else changes. Any follow-up on it goes too |

Example: "Delete Northwind Foods? Its 4 contacts and 2 deals will be kept, with no organization."
