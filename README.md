# NextRole with Supabase and GitHub Pages

Deploy the public site and private posting dashboard in one GitHub Pages site. Supabase stores jobs and articles and handles owner login. This is a fresh installation and begins with an empty database.

## 1. Create your database

1. Create a project at [Supabase](https://supabase.com/dashboard).
2. Open **SQL Editor → New query**.
3. Open the included `setup.sql`, copy everything, paste it into SQL Editor, and click **Run**.

## 2. Add yourself as admin

1. Open **Authentication → Users → Add user → Create new user**. Enter your email and choose a password. Enable **Auto Confirm User** if the form offers it, then create the user.
2. Copy the new user's **UID** from the Users list.
3. In **SQL Editor → New query**, paste the following. Replace `YOUR_USER_UID` with the UID you copied, leaving the quotes in place, and click **Run**.

   ```sql
   insert into public.nextrole_admins (user_id)
   values ('YOUR_USER_UID')
   on conflict do nothing;
   ```

Use this account when you open the dashboard. There is no public signup form. If you want Supabase to reject new self-service accounts entirely, turn off **Allow new users to sign up** in your project's Authentication configuration after creating your owner account.

## 3. Connect the website

1. In Supabase, click **Connect** or open **Project Settings → API Keys**. Copy the **Project URL** and **Publishable key**.
2. Open `config.js`. Replace the two placeholders with your URL and publishable key. The key should start with `sb_publishable_`. Keep your Supabase secret key, database password, and admin password out of GitHub.
3. Upload `index.html`, `config.js`, and `supabase-api.js` to the root of your GitHub repository. Use a clean repository if the existing one contains the earlier Cloudflare workflows.
4. Open **Settings → Pages**. Select **Deploy from a branch**, choose **main** and **/(root)**, then click **Save**. Open the published Pages URL once deployment succeeds.

## 4. Publish a job

1. Add `?view=studio` to the end of your GitHub Pages URL. Example: `https://yourname.github.io/nextrole/?view=studio`.
2. Enter your Supabase owner email and password. The site now shows the **Posting dashboard** button for your account.
3. Complete **New job**, enter the employer's application URL, and click **Publish now**.
4. Open the public GitHub Pages URL or select **Find jobs**. A published job appears without another GitHub deployment. Visitors can read published content and send listing reports, and only approved owners can publish or edit posts.

## Troubleshooting

| What you see | What to check |
|---|---|
| Set the Supabase project URL and publishable key | Check that `config.js` is in the published root alongside `index.html`, with your actual values. |
| Invalid login credentials or email not confirmed | Check the password and confirmation state under **Authentication → Users**. |
| Owner access required | Check that the signed-in user's UID matches the row you added to `nextrole_admins`. |
| The dashboard loads but jobs do not appear publicly | Verify the post is published and its publication date is already due. |

[Supabase email and password sign-in](https://supabase.com/docs/guides/auth/passwords) · [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys) · [GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
