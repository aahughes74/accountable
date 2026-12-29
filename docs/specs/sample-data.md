# Sample data

About 24 organizations in at least 6 industries, 60 contacts, 70 deals and 150 activities, all invented, with `example.com` email addresses. It includes:

- contacts at every status and deals at every stage
- won deals in each of the previous 11 months, and lost deals spread over the same time
- open deals closing over the next 3 months, and about 4 late ones
- about 5 overdue follow-ups and 8 due in the next two weeks
- stage history that matches each deal's current stage

Every sample record, activity and stage change shows "Sample data" as who added, changed or made it. The sample data adds no people who can sign in.

The data is the same each time, apart from dates, and obeys every rule in this spec. Dates are set relative to the day the data is created and are never shifted afterwards, so they age: run `npm run seed` before a demo on this computer.
