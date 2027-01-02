# Past Work screenshot updates

- [x] Replace the seven recent captures with full-page images and verify zoom access to their lower sections
- [x] Capture and add the seven supplied websites
- [x] Remove the two page-15 screenshots and reorder the opening spreads
- [x] Verify the opening pages and image zoom in the preview
- [x] Capture and add the Metro Atlanta Urban Farm website right after the other new captures

# Admin IA reorganization

- [x] Replace `/admin` agent dashboard with client-first status strip and roster
- [x] Add per-client proposal, balance, and preview status badges
- [x] Add all-client Proposals and Payments pages
- [x] Promote Social/Marketing to `/admin/social`
- [x] Rework desktop and mobile navigation
- [x] Verify typecheck and tests

# Client portal sign-in (PR #112) and client screens

- [x] Apply portal sign-in database changes (+ missing access grant) and the 15-minute health check
- [x] Deploy the portal-facing functions changed by PR #112
- [x] Deploy `client-portal` with `_shared/` (from origin/main, byte-identical)
- [ ] Publish the frontend — blocked: the new client screens (PRs #114–#118) are on GitHub main but not yet in this checkout; needs the GitHub sync, then Publish
- [ ] Client "rebuilds and approvals" screen — blocked on the user: rebuilds/approvals today belong to prospects, none linked to a client

# Ara assignee and Claude queue trigger

- [x] Ara assignee, wake-up trigger, write-only token field, delete task action (built; signed-in browser check not run)
- [x] Claude queue also fires when a card already in Ready is assigned to Claude (database only)
