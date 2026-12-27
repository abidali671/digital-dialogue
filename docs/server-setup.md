# Server setup: Payload CMS on Coolify

How to move digitaldialogue.pk from Contentful to Payload. Follow the steps in order. The live site does not change until step 8.

| Part | Where it lives |
|---|---|
| Website and admin (`/admin`) | One Next.js app on your Coolify server |
| Posts, categories, users | A PostgreSQL database on the same Coolify server |
| Images | A folder on your server, mounted into the app |

Replace these placeholders as you go:

- `YOUR_SERVER_IP`: the Coolify server's IP address
- `DB_CONTAINER`: the database's container name (step 1.4)
- `staging.digitaldialogue.pk`: any subdomain you want to test on

You need: access to Coolify, SSH access to the server, DNS access for the domain, and this repo on your computer with Node 22 or 24.

Commands marked **computer** are for PowerShell in the project folder. Commands marked **server** run over SSH.

---

## 1. Create the database in Coolify

1. Open the project, click **New Resource**, and choose **PostgreSQL** under **Databases**. Do not choose a service with "Neon" in its name.
2. Pick your server and its default destination (network). Remember the destination: the app in step 6 must use the same one. Choose **PostgreSQL 17**.
3. Set **Initial database** to `digital_dialogue`, with no spaces. Keep the generated password, and leave **Public access** off and **Port mappings** empty. Save, then click **Start**.
4. Copy **Postgres URL (internal)**. It looks like this:

   ```text
   postgres://postgres:PASSWORD@DB_CONTAINER:5432/digital_dialogue
   ```

   The part between `@` and `:5432` is `DB_CONTAINER`. The app will use this URL as it is.

The URL contains the database password. Do not commit it or paste it into chat.

### Connect from your computer

The database is closed to the internet. Your computer reaches it through an SSH tunnel.

1. **Server:** get the database's address inside Docker.

   ```bash
   docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' DB_CONTAINER
   ```

2. **Computer:** open the tunnel in a separate PowerShell window, with that address in place of `DB_ADDRESS`. Use your own SSH user if it is not `root`.

   ```powershell
   ssh -N -L 5433:DB_ADDRESS:5432 root@YOUR_SERVER_IP
   ```

   It prints nothing while it works. **Keep this window open during steps 2 to 4.** The address can change when the database restarts, so look it up again if the tunnel stops working.

## 2. Create the tables

1. **Computer:** switch to the new branch and install packages.

   ```powershell
   git checkout feat/payload-cms
   npm ci
   ```

2. Generate a secret and keep it. You will use the same value in Coolify.

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. Add these lines to `.env`. Keep the `CONTENTFUL_*` lines that are already there; the import needs them.

   ```env
   DATABASE_URL=postgres://postgres:PASSWORD@localhost:5433/digital_dialogue
   PAYLOAD_SECRET=<secret you just generated>
   ```

   `DATABASE_URL` is the internal URL with `DB_CONTAINER:5432` replaced by `localhost:5433`.

4. Create the tables.

   ```powershell
   npm run payload migrate
   ```

**Check:** the output shows two `Migrated:` lines and ends with `Done.`

## 3. Import the Contentful posts

1. **Computer:** do a trial run. It writes nothing.

   ```powershell
   npm run migrate:contentful -- dry-run
   ```

   Type `dry-run` without dashes in front. `--dry-run` is ignored, and the real import would run.

   **Check:** it ends with `Dry run: nothing written. 0 warning(s).`

2. Run the import. It takes a few minutes.

   ```powershell
   npm run migrate:contentful
   ```

   **Check:** it ends with `0 failed`. There is now a `media` folder in the project with one image file per post.

Contentful is only read, never changed.

## 4. Create your admin user

Do this before the app is online. Until the first user exists, **anyone** who opens `/admin` can create it and take over the CMS.

1. **Computer:** run `npm run dev`. If it says port 3000 is in use, use the port it prints instead of 3000 below.
2. Open <http://localhost:3000/admin> and create your user with a strong password.
3. Check that the posts are listed, and that <http://localhost:3000/blogs> shows them with images.
4. Stop the server with `Ctrl+C`.

The user is saved in the server's database, so the same login works online. You can close the tunnel now.

## 5. Copy the images to the server

1. **Server:** create the folder.

   ```bash
   mkdir -p /srv/digital-dialogue
   ```

2. **Computer:** upload the images. Use your own SSH user if it is not `root`.

   ```powershell
   scp -r media root@YOUR_SERVER_IP:/srv/digital-dialogue/
   ```

3. **Server:** count the files.

   ```bash
   ls /srv/digital-dialogue/media | wc -l
   ```

**Check:** the number matches `(Get-ChildItem media).Count` on your computer.

## 6. Create the app in Coolify

Add a second resource to the project, next to the database. The app runs on a test address first and moves to the real domain in step 8.

1. **DNS:** add an `A` record for `staging` pointing to `YOUR_SERVER_IP`.
2. **Computer:** push the branch.

   ```powershell
   git push -u origin feat/payload-cms
   ```

3. **Coolify:** open the project, click **New Resource**, and choose **Public Repository**. Pick the **same server and destination as the database**, paste this address and click **Check repository**:

   ```text
   https://github.com/abidali671/digital-dialogue/tree/feat/payload-cms
   ```

   Then set:

   | Setting | Value |
   |---|---|
   | Branch | `feat/payload-cms` |
   | Build pack | Nixpacks |
   | Port / Ports Exposes | `3000` |
   | Domain | `https://staging.digitaldialogue.pk` |

   Use `https://`. The site's security headers make browsers upgrade every request to HTTPS, so a plain `http://` address will look broken.

   Do not deploy yet. If Coolify starts a deployment by itself, let it fail and carry on.

4. Add the environment variables. Keep the defaults, so each one is available both during the build and in the container:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | The **internal** URL from step 1.4, not the `localhost` one |
   | `PAYLOAD_SECRET` | The same secret as in step 2 |
   | `REVALIDATE_SECRET` | The value from your `.env` |
   | `NIXPACKS_NODE_VERSION` | `22` |

   - The build reads posts from the database, so `DATABASE_URL` must be available during the build and the database must be running.
   - Do not use a separate build server for this app. It cannot reach the internal URL.
   - If Coolify offers **Docker BuildKit secrets** under **Build secrets**, turn it on. It keeps the database password out of the image.
   - Do not add `NODE_ENV`. Set during the build, it can skip packages the build needs.
   - Leave every `S3_*` variable out.

5. Open **Configuration > Persistent Storage**, choose **Add > Directory Mount**, and enter:

   | Field | Value |
   |---|---|
   | Source Directory | `/srv/digital-dialogue/media` |
   | Destination Directory | `/app/media` |

   Without this mount, every image uploaded in the admin is lost on the next deploy.

6. Click **Deploy**.

**Check:** the deployment finishes, and the build log shows Node 22. Then open the app's **Terminal** in Coolify and run:

```bash
pwd
ls media | wc -l
```

`pwd` should print `/app`, and the count should match step 5. If `pwd` prints another folder, change the Destination Directory to `<that folder>/media` and redeploy.

## 7. Test the app

The test address uses the same database and images the live site will use, so anything you publish here will be on the live site later. Use a test post and delete it afterwards.

- [ ] Home page, `/blogs` and a few articles open, with images
- [ ] An article with a table and one with a numbered list look right
- [ ] `/tools` pages work
- [ ] `/sitemap.xml` and `/feed.xml` list your posts
- [ ] A made-up address such as `/abc123` shows the "Page not found" page
- [ ] You can log in at `/admin`
- [ ] Create a post with a new cover image and save it as a draft: it is **not** on the site
- [ ] Publish it: it appears on `/blogs` straight away
- [ ] **Redeploy** the app: the new image still loads (this proves the mount works)
- [ ] Delete the test post and its image

## 8. Go live

1. Stop publishing in Contentful.

2. If you published in Contentful after step 3, open the tunnel again (step 1), repeat the import on your **computer** and copy the images again:

   ```powershell
   npm run migrate:contentful
   scp -r media root@YOUR_SERVER_IP:/srv/digital-dialogue/
   ```

   > **The import overwrites imported posts with the Contentful version.** If you have already edited those posts in Payload, the edits are lost. In that case skip this and add the new posts by hand in `/admin`.

3. Find where the current live site runs. Run `nslookup www.digitaldialogue.pk` and compare the address with `YOUR_SERVER_IP`. Turn off automatic deployment on the old app, so that merging in step 8.7 does not change it. **Keep the old app**; it is your rollback.

4. Move the domain to the new app:
   - **Same address:** remove `digitaldialogue.pk` and `www.digitaldialogue.pk` from the old app, then set the new app's domains to `https://www.digitaldialogue.pk,https://digitaldialogue.pk`. If the old app is not in Coolify, stop and work out what serves the domain first, because two web servers cannot share ports 80 and 443.
   - **Different address:** set the same domains on the new app, then change the DNS records for `digitaldialogue.pk` and `www` to `YOUR_SERVER_IP`. Visitors move over as DNS updates.

   Redeploy the new app after changing its domains.

5. **Computer:** clear the cache once the deployment finishes.

   ```powershell
   Invoke-RestMethod -Method Post -Uri "https://www.digitaldialogue.pk/api/revalidate" -Headers @{ Authorization = "Bearer YOUR_REVALIDATE_SECRET" }
   ```

   **Check:** the reply contains `revalidated : True`.

6. Go through the step 7 list again on <https://www.digitaldialogue.pk>.

7. When everything works, merge `feat/payload-cms` into `main` on GitHub, change the new app's branch to `main` in Coolify, and redeploy.

   A public repository does not deploy by itself when you push. Click **Deploy** after each change, or set up a webhook in Coolify.

### If something goes wrong

Give the domain back to the old app (undo step 8.4) and redeploy it. It reads from Contentful, which still has all your posts.

## 9. After go-live

- **Never delete the Directory Mount or the app without a backup of the images.** Coolify's delete dialog can remove `/srv/digital-dialogue/media` and everything in it. Read every checkbox.
- **Remove the `staging` DNS record.** The app no longer uses it.
- **Do not run the import again.** It would overwrite your edits.
- **Be careful with your local `.env`.** While the tunnel is open, `npm run dev` on your computer edits live content. For development, use a separate database.
- **Back up the database.** In Coolify, open the database, then **Backups**, and add a `daily` schedule. Click **Back up now** and check that it says **Success**. Backups are stored on the same server by default, so also turn on S3 storage for the schedule. Otherwise losing the server loses the posts and their backups together.
- **Back up the images.** The database only holds the text. On the **server**:

  ```bash
  tar czf /root/dd-media-$(date +%F).tar.gz -C /srv/digital-dialogue media
  ```

  Copy the file off the server, and repeat regularly.
- **After a few weeks without problems**, delete the old app and close the Contentful space.

---

## Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| Build fails with a database connection error | `DATABASE_URL` is missing, not available during the build, or still says `localhost`. Or the database is stopped, or on a different server or destination from the app. Fix it and redeploy. |
| `ECONNREFUSED` or a timeout on your computer | The SSH tunnel is closed, or the database's address changed. Repeat "Connect from your computer" in step 1. |
| Build succeeds but the blog is empty | The app uses a different database from the one you imported into. The build does not fail on an empty database. Compare `DATABASE_URL` with the internal URL in step 1. |
| Posts load but images are broken | The Directory Mount is missing or has the wrong path. Repeat the check at the end of step 6. |
| Uploading an image fails with a permission error | The app cannot write to the folder. Run `id -u` in the app's Terminal, then on the server `chown -R <that number> /srv/digital-dialogue/media`. |
| Build stops with `Killed` or exit code 137 | The server ran out of memory. Add swap or RAM, or stop other apps during the build. |
| `EBADENGINE` warning in the build log | Nixpacks chose a Node 22 release slightly older than Payload asks for (22.23.5). It is only a warning. If the app then fails to start, use a Dockerfile with an exact Node version. |
| `/admin` asks to create the first user | The app uses an empty or different database. Do not create a user; fix `DATABASE_URL` first. |
| An edit does not show on the site | Check the post is published, not a draft. Then clear the cache (step 8.5). |

## Optional: S3 storage instead of a server folder

You only need this if the app will run on more than one server, or if you want images off the server. Any S3-compatible service works, for example Cloudflare R2.

Avoid setting up MinIO for this. Its free edition was archived in 2026 and no longer gets security updates.

1. Create a bucket and an access key.
2. Before step 3, add these to `.env`, so the import uploads straight to the bucket:

   ```env
   S3_BUCKET=
   S3_ENDPOINT=
   S3_REGION=
   S3_ACCESS_KEY_ID=
   S3_SECRET_ACCESS_KEY=
   S3_PUBLIC_URL=
   ```

   `S3_PUBLIC_URL` is the bucket's public address. Leave it empty to keep the bucket private and serve images through the site.
3. Add the same variables in Coolify, available during the build and in the container. Redeploy after changing `S3_PUBLIC_URL`, because it is built into the security headers.
4. Skip step 5 and the Directory Mount.

Choose before importing. If you switch later, existing images are not moved for you.
