# Password hardening plan (for the owner's approval; nothing here is built yet)

## The problem, from the code (`api/_accounts.js`, `api/_session.js`)
- The owner's hash (`OWNER_HASH`) and the built-in members' hashes (`BUILT_IN`: fred, orlando, luxus, carlos) are **plain SHA-256 in a public repository**, with no salt. A plain fast hash can be tried billions of times a second offline; every password in it should be treated as guessable if it is not long and random. They are also in git history, so deleting them later does not take them back.
- Members added on the Users page are stored the same way (`A.sha(pw)` at sign-up and on the Users page).
- The session carries a fingerprint of the password hash (`f`), which is how a password change signs a user out. That keeps working with any hash, as long as the same stored value is used.
- The owner and the built-in members can sign in with the password alone (`login(deps, pw, id)` with no `id`). That is why passwords have to be unique, and why the sign-up "password already used" check is an oracle.

## What I would build
1. **A real password hash**: PBKDF2-SHA-256 through the Worker's built-in WebCrypto, 600,000 rounds, 16-byte random salt per account, stored as `pbkdf2$600000$<salt>$<hash>`. No new package, no cost.
2. **Both formats accepted at first.** A stored 64-hex value is still checked the old way; a `pbkdf2$` value is checked the new way. Members stored on the Users page are **upgraded silently at their next successful sign-in** (the server has the password at that moment). No member is asked to do anything.
3. **Hashes out of the repository.** The owner and built-in hashes move to a Worker secret (`ACCOUNT_HASHES`, JSON), read at run time. If the secret is absent the old values in the file still work, so a deploy cannot lock anyone out; once the secret is set and tested, a later change deletes the old values from the file.
4. **A small local script** (`scripts/hash-password.mjs`) that you run on your own computer to make the new hash for a password. The password is typed there and never sent to me or to GitHub.
5. **Tests**: both formats verify, a wrong password fails, the salt differs per account, the silent upgrade happens once, the session fingerprint survives the upgrade, and the login time for a failed attempt does not reveal which account exists.

## Cost and risk, stated plainly
- A 600,000-round hash takes roughly a tenth of a second per check on a Worker. The password-only path checks every built-in account (about six), so one such attempt costs about a second of CPU. That is fine for real logins and means the missing rate limit matters more: a flood of wrong passwords would be expensive to answer. **I would not ship this without the Cloudflare rate-limit rule you have yet to add**, or I would first limit password-only attempts in code.
- Mistakes in login code can lock people out. That is why the old format stays accepted until the new secret is proven, and why this should go out in one small push with the login tests green.

## What you would have to do
- **Change the five passwords** (owner, fred, orlando, luxus, carlos). The old ones are in the public history and must be treated as known. This is the step that actually removes the risk; the hash upgrade alone only helps the members who are not in the repository.
- Run the local script for each, put the output in the Worker secret, deploy, test sign-in as each account, then tell me to remove the old values.

## Decisions I need
1. **Keep the password-only sign-in** for the owner and built-ins? Dropping it (a username is always required) removes the uniqueness rule and the sign-up oracle but changes how you and the built-in members sign in.
2. **Owner second factor:** the site already supports passkeys (`api/passkey.js`). Require the owner to have a passkey registered and refuse owner password-only sign-in from then on? (Recommended; do it after item 3 so you cannot lock yourself out.)
3. **Rotate all five passwords** as above?
