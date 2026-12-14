# Math Trainer

A responsive practice game for grades 6–9. The Arithmetic Playground demo includes three unlockable missions with untimed practice and optional speed challenges.

## Run locally

Requires Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Set `PLAYWRIGHT_CHANNEL=chrome` to use an installed copy of Google Chrome for the browser tests. Serve the production build with a fallback to `index.html` for app routes.

Guests can play and save completed rounds in the current browser. Exit or reload an unfinished round to discard it. Grades track separate records, and the header totals include all grades. Timed rounds last 60 seconds, count answered questions only, and award XP without granting stars.

## Supabase setup

1. Create a project named **Math Trainer** in the intended Supabase organization. Select Central EU (Frankfurt) for the team pilot.
2. Authenticate the Supabase CLI and apply the migration with `supabase link --project-ref YOUR_PROJECT_REF` followed by `supabase db push`. Use `supabase start` to run the development backend with Docker instead.
3. Run `supabase config diff` and `supabase config push` to apply the email settings. If using the dashboard, enable email signups and copy [the code template](supabase/templates/magic_link.html) to both **Magic Link** and **Confirm signup** so first-time and returning learners can use the same form.
4. Copy `.env.example` to `.env.local`, add the project URL and **publishable** key, and restart the app. Keep the service-role key out of client configuration.
5. Sign in as a project team member, complete a round, and sign in to the same account in a second browser. Check that progress appears there, retries keep totals stable, and a separate team account has independent progress.

Supabase's default email sender is limited to project team members. Set up custom SMTP before inviting external learners. See [Supabase's SMTP guide](https://supabase.com/docs/guides/auth/auth-smtp).

Supabase Auth stores account identity. PostgreSQL stores completed attempts under the learner's account and exposes mission records and achievements as views of those attempts. Every attempt has a stable ID, so uploading again after a connection failure leaves totals intact. A successful sign-in imports completed guest rounds into the account and queues them for upload. The app caches pending rounds on the current device and retries when online, while visible, or when the learner selects **Sync now**. The current grade and map selection are browser preferences.

## Add a topic

Add a `Topic` to [the topic registry](src/topics.ts) using a stable ID, grade list, and ordered missions. Each mission has a unique ID within its topic, an optional prerequisite from the same topic, and a question generator for the supported answer interaction. Existing screens and persistence use the topic and mission IDs automatically. The demo has its own namespace so its results stay separate from future curriculum records.
