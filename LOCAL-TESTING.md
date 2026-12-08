# Prunity Audio website

The site is static HTML, CSS and JavaScript. Keep the website files and assets together. The existing CNAME points to prunityaudio.com.

## Preview locally

Open index.html, or run the following from the folder containing index.html and visit http://localhost:8000.

```sh
python -m http.server 8000
```

The two six-second recordings in the audio demo play only on request. Starting one pauses the other. The App Store buttons link directly to Prunity Audio.

## Contact and newsletter

The website is configured for the existing prunity-audio Supabase project. Its database setup has already been applied. The site uses a browser-safe publishable key.

- In the Supabase dashboard, open Table Editor, select the **prunity_website** schema, and open **messages** to read contact messages and reply using their email addresses.
- In the same schema, **newsletter_subscribers** holds opted-in email addresses, signup dates and consent. The contact checkbox starts unchecked. Visitors can also subscribe without sending a message.
- Use the subscriber list with your mailing tool. Honour unsubscribe requests there and in the stored list. The website collects signups; your mailing tool handles newsletter delivery.
- Publish the supplied files to the current website host to make this design and the direct forms available at the custom domain.

To reproduce this setup in a separate Supabase project, run supabase/website.sql in its SQL Editor, then set the new project URL and browser-safe publishable key in website-config.js. With those settings empty, the forms open a draft addressed to farnaz@prunityaudio.com for the visitor to send. In that mode the team processes newsletter requests received by email.

The SQL adds only website-specific tables and a submission function. The public submission function stores a message and its optional newsletter signup in one transaction. Website visitors cannot query or edit the tables. Repeated signups for the same email are deduplicated. When the site cannot confirm a submission, it keeps the visitor's text available for retry or email.

## Quick checks

Use a test address to send a message with the checkbox off, a message with it on, and a newsletter-only request. Confirm two messages and one subscriber for the opted-in email. Repeating a newsletter-only request for the same address should keep one subscriber record.
