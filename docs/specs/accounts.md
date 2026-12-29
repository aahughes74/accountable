# Sign-in, people and the user menu

## Signing in

People sign in with an email and password, through Supabase Auth. There is no sign-up page, password reset or other way to sign in. There are no roles: everyone who is signed in can see and change everything.

- **A1.** Signed out, every address shows the sign-in screen: an email field, a password field and a "Sign in" button. After signing in, the page at that address is shown.
- **A2.** A wrong email or password shows "Email or password is incorrect" and keeps the email. If Supabase can't be reached, the screen says so and the person can try again. A field left empty asks for it.
- **A3.** Sign-in lasts across refreshes and restarts of the browser, until the person signs out. If it ends for any other reason, the sign-in screen appears.
- **A4.** Signing out applies to this browser only. Nothing loaded while signed in stays on screen or in memory.
- **A5.** The backend refuses every API request without a valid sign-in, apart from the health check. It takes the person from the sign-in token, never from anything else in the request. If it can't fetch the keys that check the token, the request fails without signing the person out.

## Adding and removing people

This is done in Supabase's dashboard, by whoever manages the project.

- A person is added with an email and password under Authentication, Users, with sign-ups turned off so that nobody can create their own account.
- Their full name is the `full_name` entry in the user's app metadata, which people can't change for themselves. It is set in the dashboard's SQL editor after adding them, with their own name and email in place of the examples. Without one they are shown by their email.

  ```sql
  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}') || '{"full_name": "Sam Jones"}'
  where email = 'sam@example.com';
  ```

- Deleting a person stops them signing in. They can carry on for up to an hour, until their current token expires. Their name stays on the records they added or changed.
- A changed name shows everywhere once that person has used the app again with a new token, which takes up to an hour or a fresh sign-in.

## Who added and changed what

- **A6.** Every organization, contact, deal and activity records who added it and who last changed it. Every stage change records who made it. A new record's "last changed by" is the person who added it.
- **A7.** These count as changing a record:
  - saving an edit to it
  - moving a deal to another stage
  - marking a follow-up done, or undoing that
  - a contact becoming a customer because a deal was won (D1), by the person who won it
- **A8.** These don't: moving a card within its column (B3), other cards shifting to make room, links being cleared because something else was deleted, and logging an activity on a contact or deal.
- **A9.** Organization, contact and deal pages show "Added by" and "Last changed by" with the person's name. Each timeline entry, stage changes included, and each entry in the dashboard's recent activity shows who did it. An activity shows who added it. The tables, the board and the follow-ups list don't show names.
- **A10.** Sample records show "Sample data" as the person. Records made before sign-in existed, in a local database, show "Unknown".

## User menu

A round button at the right of the top bar shows the signed-in person's initials: the first letters of the first and last words of their full name, or the first letter of their email.

- **A11.** The menu shows the person's name and email, a theme choice of Light, Dark and System (M1 to M3), with the current one marked, and "Sign out".
- **A12.** The menu works with a keyboard: Enter opens it, the arrow keys move, Enter chooses and Escape closes it.
