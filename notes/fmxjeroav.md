# Fewer GitHub emails (flag fmxjeroav)

**Why they come:** every night shift PR gets an automatic comment from Cloudflare's build bot ("preview is ready"). The PRs are opened under your account, so GitHub counts you as part of every thread and emails you each comment. Same for BD's repos. This is an account setting, so the night shift can't flip it for you. Takes about 2 minutes:

1. Open github.com/settings/notifications (profile picture > Settings > Notifications).
2. Default notifications email: leave as is.
3. **Participating, @mentions and custom**: uncheck **Email**, keep **On GitHub**.
4. **Watching**: uncheck **Email**, keep **On GitHub**.
5. **GitHub Actions**: keep **Email** on and tick **Only notify for failed workflows**.
6. **Dependabot alerts**: keep Email on (those are real "something's wrong" ones).
7. Save. It covers every repo, BD's included.

**The "something is wrong" part:** that already lives in the Hub. A failed merge or a broken build shows up as a red "failed" line in the night shift run, and a broken app shows on the To test list. If you also want an email when a Cloudflare build fails: Cloudflare dashboard > Notifications > Add, and pick the Workers build failure alert if your plan offers it. That one only fires when a deploy actually breaks.

If you'd rather keep emails just for PRs you open yourself by hand, step 3 can stay on and only step 4 changes. The bot comments will still email you then, though.
