# Beta testing guide

## Test accounts

Never create these on the production database. Use a Vercel **preview** deployment with its own database branch, or a local database.

```bash
ALLOW_TEST_ACCOUNTS=1 TEST_PASSWORD='pick-a-password-10+' npx tsx scripts/seed-test-accounts.ts
```

The script refuses to run when `VERCEL_ENV` or `NODE_ENV` is `production`. It removes and recreates only accounts whose email ends in `@roost.test` (a reserved domain that can't receive mail). Every login uses `TEST_PASSWORD`.

| Account | What it tests |
| --- | --- |
| `single@roost.test` | Single-location dealer, 6 live units, profile complete |
| `multi@roost.test` | Dealer with two extra locations |
| `owner-staff@roost.test` | Owner, plus staff `manager@`, `salesperson@`, `inventory@`, `readonly@` (all `@roost.test`) |
| `large@roost.test` | 400 live units (search paging, dashboard speed, bulk actions) |
| `incomplete@roost.test` | Blank profile, drafts with missing price and description (onboarding checklist, publish blocking) |
| `badcsv@roost.test` | Upload [`docs/test-data/bad-inventory.csv`](test-data/bad-inventory.csv): bad years, prices, types, a duplicate stock number and a broken quote. Expect every row's problem listed and no units lost. |
| `suspended@roost.test` | Login is refused with the suspended message; listings hidden from search |
| `invited@roost.test` | Status Invited with no password: log in is refused; resend the invitation from Admin and accept it |
| Admin | `/admin/login` with `ADMIN_PASSWORD` |

## Test plan

Run these on a preview deployment before inviting each new group of dealers.

1. **Invitation to first listing:** Admin → Dealers → Add dealer (invite ticked) → open the emailed (or shown) link → set password and agree → dashboard shows the checklist at 0% → follow it to a published unit → checklist reaches 100% and disappears.
2. **Incomplete onboarding:** log in as `incomplete@`, hide the checklist, log out and in, and bring it back. Admin → Beta shows where they stopped.
3. **Roles:** each staff login sees only what its role allows (read-only can't edit; salesperson can't import; inventory can't see leads). Direct URLs redirect with a "your role can't…" notice.
4. **Suspension:** suspend a logged-in dealer from Admin; their next click goes to the login page, their listings leave search, staff are out too.
5. **Cross-dealer access:** as one dealer, open another dealer's listing edit URL, lead URL and export URLs. Expect "not found" or a redirect, never their data.
6. **Buyer access:** signed out, or signed in as a buyer, `/dealer/*` and `/admin/*` redirect to their logins.
7. **Bad uploads:** a PDF, an `.xlsx`, a 20 MB photo, an SVG logo. Each gets a plain-English message.
8. **Bad CSV:** the file above, then a valid file. Inventory is never wiped by a bad file.
9. **Duplicate submissions:** double-click send on the lead, help and pricing forms. Only one is stored.
10. **Password reset:** request one for a real and a made-up email (same message both times); use the link once (works) and again (expired).
11. **Mobile:** run through 1 and 3 on a phone. Search loads 20 at a time; photos load as you scroll.
12. **Error states:** visit a removed listing, an expired reset link, and a page while logged out.
13. **Pricing interest:** submit each option on `/dealers/plans`. It appears under Admin → Requests → Pricing, separate from buyer leads. No payment details are asked for.
14. **Backup/restore:** follow the restore steps in [OPERATIONS.md](OPERATIONS.md) into a scratch database once.

## Batch 8 checks (closed beta operations)

1. Invite a new dealer. Open the link, then resend: the old link stops working. Accept the new link and check that Admin → Beta moves them through the stages.
2. In the checklist, press "Send test lead". The email arrives and the step ticks off.
3. As a salesperson, report a problem with a screenshot. The read-only colleague and other dealerships can't see it; the owner and managers can.
4. In Admin → Requests, set the priority and status. The dealer sees the new status but not the internal note.
5. Share a feature idea and merge a duplicate into it. On Feature ideas, vote and take the vote back (one vote per dealership).
6. Send an announcement to chosen dealers. Only they get the email and banner, and closing the banner hides it only for that person.
