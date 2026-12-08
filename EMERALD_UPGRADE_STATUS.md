# Emerald platform upgrade — staging

The source branch intentionally does not deploy automatically. Do not merge until the build, regression suite, banner asset, and live database checks are complete.

## Original banner

The user-supplied WebP is 2048 × 684, SHA-256 50b2ee858132d70fc18c5e032bebca2ae54c652c59e08e742acf1ee658e65cab. The available GitHub connector accepts binary blobs as base64, but the attachment's original bytes are not exposed to that connector. Upload the unchanged file as public/assets/home-hero-v3.webp. The build then verifies the hash and selects the versioned path. Before that file is present, it uses the existing banner and prints an explicit warning. Do not claim the replacement is complete before the file exists.

## Database

Apply supabase/migrations/025_steam_media.sql to a staging Supabase project first. It adds metadata and a private Storage bucket, while retaining old JPEG data. Video uploads have a 20 MiB per-file cap and server-side bucket MIME restrictions. Client checks the header and file size. Storage RLS controls object paths and administrative operations. External links are restricted to canonical HTTPS YouTube/Vimeo links. Signed playback URLs expire after one hour. Real storage quota, actual network uploads, content moderation/malware scanning, production privileges and video playback need separate live verification. Legacy image management continues before migration. No service plan changes were made.

## Deployment

Existing published release remains unchanged until the staged changes are built and reviewed. SQL and browser tests use a local database fixture and synthetic account; they do not prove live Supabase behavior. The actual publication should be verified against gh-pages release metadata.
