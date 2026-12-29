# Search

A search box in the top bar, on every page, labeled "Search all records", finds any organization, contact or deal. It is separate from the search box on each table (T1, T2), which filters that table only.

- **S1.** Typing shows matching records in a list under the box, grouped as Organizations, Contacts and Deals. A group with no matches is left out.
- **S2.** A record matches when its name contains the typed text, in any case: "north" finds "Northwind Foods". Spaces at either end of the text are ignored, and an empty box shows no list. Other fields are not searched.
- **S3.** Each result shows the name. A contact or deal also shows its organization, if it has one.
- **S4.** A group shows up to 5 results, names that start with the typed text first, then in name order. If there are more, the group says how many, such as "3 more. Type more to narrow the list."
- **S5.** Choosing a result, by click or Enter, opens its page, closes the list and empties the box. The arrow keys move through the results, and Escape closes the list.
- **S6.** With no matches the list says "No records match your search". While records are loading it says so, and if they can't be loaded it says what went wrong, with Try again.
- **S7.** Results include records that other people have added, as of the last time the app loaded them (G9).
