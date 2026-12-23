# StarCloud — Feature Status aur Batch Plan

> Tarikh: 26 October 2026. Ye file hi single source hai: kya bana, kya baaki hai.
> Faisle (D-list) aur round-3 faisle neeche **Appendix** mein hain (purani analysis docs hata di gayi hain).
> Reference zips (`Analyse-File/`) aur analysis dumps repo se hata diye gaye; purane commits mein milenge.
> Master spec: `All VM Maker PROMPT/StarCloud VM MAKER WEBSITE MASTER-PROMPT.txt`.

## 0. Legend

| Chinh | Matlab |
|---|---|
| ✅ Done | Code hai aur test ho chuka hai (kaise test hua, wo column mein likha hai) |
| 🟡 Partial | Kuch hissa bana hai, baaki pending hai |
| ⬜ Pending | Abhi nahi bana |
| 🚫 Out of scope | User ke faisle se bahar. Build nahi hoga |

Test ka level:
- **Live** = running panel par `curl` ya browser se check kiya.
- **Syntax** = sirf `node --check` / EJS compile.
- **Sandbox-blocked** = is sandbox mein `/dev/kvm`, QEMU, `genisoimage` nahi hain, isliye real VM test nahi ho sakta. Ye user ke GitHub Codespaces / real server par hoga.

---

## 1. Ek nazar mein (batch-wise)

| Batch | Naam | Status | Kya hai |
|---|---|---|---|
| 0 | Base aur foundation | ✅ | Security fixes, branding, `.env.example`, Discord account pages |
| 1 | Host safety + security | 🟡 | KVM detect + lock, nested KVM, capacity guard, maintenance, emergency, audit log, installer, file manager, nested KVM toggle, CPU model (pehle 3 deep features: 1 poora, 2 partial). Neeche pending list dekho |
| 2 | VM lifecycle + monitoring + promo | ⬜ | Boot log, expiry/renew/suspend, giveaway (coupons 🚫 Batch 4 mein drop), shared IPv4 + auto port block, snapshots, backup/restore, status page, referral, flash sale |
| 3 | Auth, accounts, guest agent | ⬜ | 2FA, lockout, password reset, sessions, owner tier, API keys, sub-users, impersonation, guest agent, sshx, noVNC |
| 4 | Commerce + support | ⬜ | Plans/add-ons, UPI manual confirm, email verify, invoices (pending) |
| 5 | Product lines + networking + API | ⬜ | VDS (CPU pinning, guaranteed RAM), LXD Bot Hosting (Linux only), port-forward manager, rDNS, firewall, bandwidth, public API + CLI |
| 6 | AI + site + UX + deploy | 🟡 | Turn 7 faisle: AI, site, Fun Mode, PWA, auto-update skip. Done: dark/light, Ctrl+K, skeleton helper, Hinglish nav labels (partial), Docker + CI |
| Later | Roadmap | ⬜ | Multi-node cluster, storage VPS, managed DB hosting, one-click apps, reseller |

---

## 2. Batch 0 — Base aur foundation (✅ done, commit `9aba67f`)

| Feature | Test |
|---|---|
| Session secret env se (`SESSION_SECRET`), warna random file mein store (0600) | Live: server log |
| Cookie `httpOnly`, `sameSite`, `secure` (production par) | Live: login 200 |
| Discord unverified email se account match nahi (takeover fix) | Syntax + code review |
| `/link-discord-account`, `/create-account-discord` GET routes + `views/discord-account.ejs` | Live: redirect `/login?error=` (404 nahi) |
| Shell injection fix (`execSync` string → `execFile` argv) | `grep` review |
| Public `/api/settings` se secret keys filter | Live: JSON mein secret nahi |
| VM password required, minimum 8 characters (form + server) (D-24, D-15) | Live: `400` short password par |
| `/favicon.ico` sahi path par | Live: 200 |
| StarCloud logo/banner (512×512, 1600×899, WebP bhi) | Live: images 200 |
| `.env.example`, `.gitignore` mein `.env` | Git status |
| `LICENSE` (MIT) — original HKVM copyright notice + KingSlayer line | File mein; commit pending |

---

## 3. Batch 1 — Host safety + security (🟡)

### 3.1 Ho chuka hai

| Feature | Status | Test |
|---|---|---|
| Host KVM detect (`/dev/kvm`, vmx/svm flag, nested) | ✅ | Live: `/api/admin/operations` → `capabilities.kvmAvailable=false` + reasons |
| Installer KVM report → `data/install-kvm-report.json` | ✅ | `bash installer.sh --skip-system` dry run; JSON valid |
| KVM lock UI (locked option par har click warning; 3rd click permanent-block notice) | 🟡 | JS syntax ✅. **Browser click test pending** (Codespaces par) |
| Create 409 `KVM_BLOCKED` (KVM ya nested ON maangne par, no-KVM host) | ✅ | Live curl: `enable_kvm=1` → 409; `nested_kvm=1` → 409; field na dene par KVM check pass |
| Edit 409 `KVM_BLOCKED` | ✅ | Live curl: `PUT /api/vms/:id/edit` `enable_kvm=1` / `nested_kvm=1` → 409; `0` → 200 |
| Nested KVM DB default `0` (purani VMs safe) + form se explicit | ✅ | DB check: `enable_kvm=0, nested_kvm=0` |
| Nested 400 `NESTED_NEEDS_KVM` (KVM OFF par nested ON) | ✅ | Code review (KVM host par test pending) |
| Capacity guard (RAM sab VMs + 1024 MB host; vCPU ≤ logical CPU × 4) | ✅ | Live: 999999 MB → 409 `CAPACITY` |
| Maintenance mode (503 page, admin bypass, JSON 503 for anon API) | ✅ | Live: on → /dashboard 503, /login 200; off → 302 |
| Emergency stop-all / reboot-all (typed confirm "STOP ALL") | ✅ | Live: wrong confirm 400; "STOP ALL" → count=1, audited |
| Audit log (table + page + CSV export) | ✅ | Live: JSON + CSV OK; anon 401 |
| File manager — admin aur customer (sabhi users, D-17) | 🟡 | Live vs test SSH server (chroot): list/read/write/mkdir/rename/chmod/upload/download/delete; permission (customer sirf apna VM) ✅. **Real VM par test pending** |
| Installer admin account setup (Enter = `admin`/`admin`, D-14 — security note) | ✅ | `installer.sh` test: exit 0, `.env` mode 600 |
| Installer terminal: sirf StarCloud logo + step status (spinner, ✔/✖); raw output `logs/install.log` mein; `--verbose` se screen par | ✅ | Local test: `script` (TTY) + fake apt-get, `--skip-system` aur full run; failure path: ✖ + log tail + exit code |
| Installer preflight (root, OS, RAM/disk/CPU, KVM, systemd, internet, port 8080 check) + final summary box | ✅ | Sandbox run; real Codespaces/Debian run pending |
| Installer OS images: default `all` (sare 12 OS download); `--os-images none` se skip, `ask` se poochhega; `--all-os` alias; `services/os-templates.js` single source; cache `~/vms/templates/<key>-template.qcow2`; existing files kept, one failure does not stop the rest | 🟡 | Pty run with fake curl: 11 ✔, 1 forced failure reported, summary correct; 'n' path skips. Sandbox ka network cloud hosts tak nahi jaata (real download VPS par verify karna hai) |
| Installer animated StarCloud logo (rainbow repaint every 120 ms in a scroll region; paused during prompts; final colours kept) | ✅ | pyte terminal emulation: banner stays on top, cursor not moved by repaints (0 mismatches), region reset on exit |
| OS templates: 17 built-in cloud images (Ubuntu 26.10/26.04/24.04/22.04, Debian 13/12/11, CentOS Stream 10, AlmaLinux 10/9, Rocky 10/9, Fedora 44, openSUSE Leap 16.0 + Tumbleweed, Alpine 3.24, Arch). Removed (old/EOL-soon): AlmaLinux 8, Rocky 8, CentOS Stream 9, Fedora 43, Leap 15.6. Fedora/Alpine use folder-listing resolver for build numbers. Gentoo: admin custom URL se (UEFI). Slackware: skip (no official cloud image) |
| Self-service signup (`/signup`, username + password, email optional, auto-login) + Settings > Security on/off | ✅ | curl + jsdom PASS; Discord signup button same page |
| LXD-ready badge + quickstart on VM detail (built-in OS templates) | ✅ | jsdom user/admin PASS |
| Installer ka panel background service (`installer.sh --start/--stop/--status`, `setsid` + PID file) | 🟡 | Sandbox: install ke baad panel pty band hone par bhi chalta hai (pid check + login 200), `--stop`/`--start` cycle ✅. systemd unit file `systemd-analyze` ✅; real `systemctl` start real server par pending |
| `STARCLOUD_DATA_DIR` installer `.env` mein (DB project ke andar) | ✅ | Code + dry run |
| Live: `/api/admin/operations` JSON shape | ✅ | `capabilities`, `maintenance`, `vms` keys |

#### 3.1a Fix round (user screenshots, 2026-10-30)

| Item | Status | Kya badla / test |
|---|---|---|
| **KVM ek hi switch** (user ka decision): "KVM On / Off" ke saath state text On/Off; "Nested KVM" toggle hata diya (create + edit). Nested ab KVM ke saath chalta hai (ON = VM ke andar VM). DB `nested_kvm` = `enable_kvm` (same value). | ✅ | Create/edit pages 200, nested toggle HTML mein nahi; inline JS `node --check` OK; API: no-KVM host par `enable_kvm=1` → 409 `KVM_BLOCKED`, `0` → 200. Browser click test pending |
| Duplicate VM name → raw SQLite error hata kar saaf message (409 `NAME_TAKEN`), create + rename dono | ✅ | Live: `taken` naam par create 409; rename `other`→`taken` 409 |
| Failed create ka row rollback (template download fail → row delete, naam free) | ✅ | Live: download fail (sandbox network) → 500, `newvm` list mein nahi, dubara same naam pe bhi naam ka error nahi |
| SSH port validation: 1024–65535 aur kisi aur VM ka port nahi (400 `SSH_PORT_RANGE` / 409 `SSH_PORT_TAKEN`) | ✅ | Live: port 77 → 400; port 2222 (dusri VM par) → 409 |
| Installer: user ke `hkvm-master-fix.sh` ke steps (libvirt + helper services, swap 4 GB sirf jab koi swap na ho, swappiness 10, `genisoimage` / `cloud-localds` / `qemu-img` check) | ✅ | Fake apt + fake tools run: 12/12 ✔; apt-fail path: ✖ + log tail; sandbox mein `mkswap` nahi → warning, swap skip (installer nahi ruka) |

| **Installer ek hi file:** `start-panel.sh` hata kar `installer.sh` mein merge. Modes: `install` (default), `--start`, `--stop`, `--status`. Install ke baad panel turant chalta hai | ✅ | Full install under pty: 12/12 ✔, panel ONLINE; terminal band hone ke baad bhi RUNNING; `--stop` → `--start` → `--status` RUNNING, login 200 |
| **Panel install ke baad band ho jata tha** (root cause: `nohup` bina `setsid` ke terminal band hone par process mar jata) | ✅ | `setsid nohup node app.js` ke saath survive karta hai (ppid 1); test: pty close ke baad login 200 |
| **VM ownership (security):** customer doosre user ke VM ke `/api/vms/:id/*` aur `/vm/:id/*` (stats, logs, console, ssh, snapshots, ISO, command POST) dekh/chala sakta tha | ✅ | Global guard `app.js` (`VM ownership guard`): admin sab, customer sirf apna VM; non-owner → 404. Test: cust1 → admin VM 404 (11 routes + POST), own VM 200, admin 200, anon login redirect |
| Admin + customer GET routes smoke test (sab pages/API) | ✅ | 34 admin pages 200; VM detail/edit/console/files/ssh 200; customer dashboard/vms/profile 200; `/api/discord-auth-url` 400 `Discord auth not configured` (Discord setup nahi hai, expected) |

**User ko Codespaces/VPS par:** jo purana VM `test` (4096 MB) dikh raha tha, usko **All VMs** se delete karein, phir naya VM banayein. Guest RAM host RAM ka aadha rakhein (4 GB VPS par ~2048 MB guest).

### 3.2 Pending (Batch 1 ke andar hi baaki)

| # | Feature | Kaam | Faisla / reference |
|---|---|---|---|
| 1 | **Per-VM security scan** | Miner process, failed login count, suspicious cron check; admin VM detail page par | Master spec §12, SKVM alerts |
| 2 | **Discord webhook field** | Settings mein ek field, default khali; khali ho to kuch nahi bheja jayega | D-16 |
| 3 | **CPU model select — HKVM style animation** | Preset dropdown + custom CPU name base mein hai. Animation/tilt style aur custom name ka live check pending | D-11 |
| 4 | **Installer real test** | Debian + root + systemd + apt. Sandbox mein `/dev/kvm` nahi, isliye Codespaces par test | Pterodactyl-style installer (user ka faisla) |
| 5 | **Real QEMU boot test** | VM create → boot → SSH. Nested guest test bhi | Sandbox-blocked |
| 6 | **Cloud-init ISO tool** | Installer mein `genisoimage` ensure karna (sandbox mein missing) | Live log se pata chala |
| 7 | ~~Known bug: edit 200 par seed fail~~ | ✅ Fix ho gaya: edit ab seed rebuild ka result wait karta hai; fail par response mein `warning` aur edit page par yellow message. Test: genisoimage ki kami par warning aaya | Done |

Pehle 3 deep features ka status:
1. **File manager** — ✅ backend + pages; 🟡 real VM test pending.
2. **Nested KVM toggle** — ✅ (create/edit, DB, 409 lock). Host par KVM ho to ON test pending.
3. **CPU model select (VPS + VDS, same create form)** — 🟡 preset + custom name base mein hai; HKVM animation pending.

---

## 4. Batch 2 — VM lifecycle + monitoring + promo (⬜)

| # | Feature | Source / faisla |
|---|---|---|
| 2.1 | Boot log viewer (serial + cloud-init, live) | Master §3 |
| 2.2 | VM expiry, renew, expiring list | Master §9 |
| 2.3 | Suspend / unsuspend with reason | Master §3 |
| 2.4 | Bulk power ops UI (server endpoint, Batch 1 ke emergency ke saath) | Master §3 |
| 2.5 | 🚫 Coupons: turn 6 mein Batch 4 ke saath drop (commerce scope) | — |
| 2.6 | Giveaway codes (N codes, one-time claim) | D-7 |
| 2.7 | Single public IPv4 + har VM ko automatic alag port block | D-9, D-18 |
| 2.8 | IP pool page (basic: add IP/CIDR, free/assigned/reserved) | Master §6.1 |
| 2.9 | Snapshots: restore, delete, schedule; safety snapshot before risky op | Master §3, §13 |
| 2.10 | Backup (local) + restore + download | Master §4 |
| 2.11 | Public status page + uptime history | Master §11, SKVM `status.html` |
| 2.12 | Referral program | Master §9 |
| 2.13 | Flash-sale / event banner + countdown | Master §9 |
| 2.14 | VM watchdog, crash-loop detect, boot order after host reboot | Master §13 |
| 2.15 | Host protection alerts (RAM < 10%, disk < 5%) | Master §0 |
| 2.16 | `/health` + Prometheus `/metrics` | Master §12 |

Note: Batch 1 pending #7 (edit 200 par seed fail) bhi yahin fix hoga.

---

## 5. Batch 3 — Auth, accounts, guest agent (⬜)

| # | Feature | Source |
|---|---|---|
| 3.1 | 2FA TOTP + QR + backup codes | Master §2 |
| 3.2 | Login lockout, rate limit, optional IP ban | Master §2 |
| 3.3 | Password reset (expiring token) + email verify (toggle, Brevo SMTP) | Master §2 |
| 3.4 | Session list (device info) + remote revoke | Master §2 |
| 3.5 | Owner tier (owner > admin > user) + owner console | Master §2, Phase 2 |
| 3.6 | API keys with scopes + last-used | Master §2 |
| 3.7 | CSRF, input validation (zod), Helmet | Master §16 |
| 3.8 | Captcha (Turnstile) + disposable-email block | Master §2 |
| 3.9 | Sub-users / per-VM permissions | Analysis (Mpanel, NKVM) |
| 3.10 | Admin impersonation (customer consent + audit) | Master §12 |
| 3.11 | Guest agent (Python, cloud-init se install) + SSH fallback | Master §4, NKVM |
| 3.12 | File manager advanced: zip/unzip, search, code editor, chunked 200 MB upload, pull-from-URL, trash, Git clone | D-17, Mpanel, HVM-8 |
| 3.13 | SFTP access to guest | Mpanel, Nobita |
| 3.14 | sshx shareable terminal link (tmate nahi) | D-4, master §3 |
| 3.15 | noVNC graphical console, xterm multi-tab, session recording | Master §3 |

**Owner remote support aur telemetry: 🚫 (D-23).** Owner tier mein ye feature nahi hoga.

---

## 6. Batch 4 — Commerce + support (🚫 OUT OF SCOPE, turn 6)

> **Turn 6 faisla:** Batch 4 poora drop. Invoices, GST, coupons, support tickets aur payments implement nahi honge. Panel customers ko becha jayega aur owner ki income panel bechne + 25–30 VPS chalane se hogi, isliye expiry / suspend / recreate flows zaroori hain (Batch 2 mein). Billing later phase mein (unchanged).
> Neeche ke 4.1–4.5 sirf reference ke liye hain, ab kaam nahi honge.

| # | Feature | Faisla |
|---|---|---|
| 4.1 | Plans (VPS / VDS), billing cycles, add-ons (dedicated IPv4, extra RAM/CPU/disk, ports) | Master §9 |
| 4.2 | UPI manual confirmation (admin confirm karega; website par payment gateway nahi) | User ka faisla: manual UPI |
| 4.3 | Support: Discord par manual (website par ticket system nahi) | User ka faisla (29 Oct) |
| 4.4 | Email verification (Brevo SMTP, toggle) | Master §2 |
| 4.5 | Invoices / GST | Master §9 — decision: abhi skip (sales < ₹20 lakh/yr threshold; CA se confirm) |

Hata diya gaya: custom price per order (D-5), order record table (D-6), Razorpay / website payment gateway.

## 7. Batch 5 — Product lines, networking, API (⬜)

| # | Feature | Note |
|---|---|---|
| 5.1 | VDS: CPU pinning (vcpupin), guaranteed RAM, hugepages optional, host-passthrough, CPU overallocation nahi | Master §1, §9.1 |
| 5.2 | LXD Bot Hosting (Linux LXC containers, sirf Bot Hosting product mein) | Master §1.1B; **HARD RULE: sold VPS/VDS hamesha KVM VM, kabhi LXC nahi** |
| 5.3 | Bot templates (eggs): Discord.js, Discord.py, Node, Python, n8n; auto-restart, GitHub deploy | Master §1.1B |
| 5.4 | ✅ LXD-ready badge + quickstart box (VM detail, built-in templates) | Master §1.1A; customer khud run karta hai |
| 5.5 | Port-forward manager (visual, bulk ranges) | Master §6 |
| 5.6 | rDNS / PTR editor | Master §6 |
| 5.7 | Per-VM firewall UI (nftables) | Master §6 |
| 5.8 | Bandwidth metering + quota + throttle | Master §6 |
| 5.9 | Public API `/api/client` + `/api/application`, CLI, OpenAPI doc | Master §7 |
| 5.10 | Webhooks with HMAC signing + retries (events) | Master §7 |
| 5.11 | Cloudflare Tunnel / Tailscale / Playit (optional) | Master §6 |
| 5.12 | Cron schedules (power / backup / snapshot / command) | Master §7 |

**RDP / Windows / XRDP: 🚫 (D-3, D-26).** Master spec ke product list mein ye hai, par user ne bahar kiya hai.

---

## 8. Batch 6 — AI, marketing site, UX, deploy (🟡 partial, turn 7 faisle)

> **Turn 7 faisle (user ke jawab):** Q1 AI = **skip** (6.1–6.6 abhi nahi). Q2 marketing site = **skip** (6.7). Q3 language = **English + Hinglish** (poora Hindi nahi). Q4 UX = **basics** (Ctrl+K, skeleton, dark/light; PWA aur Fun Mode nahi). Q5 deploy = **Docker + CI tests** (auto-update aur rollback nahi).

| # | Feature | Status | Kya hua / test |
|---|---|---|---|
| 6.1 | AI assistant (default OFF, D-10) | 🚫 | Turn 7: abhi skip (user ka faisla) |
| 6.2 | AI do tier (owner/admin vs customer) | 🚫 | 6.1 ke saath skip |
| 6.3 | Gemini key `.env` mein (D-20) | 🚫 | 6.1 ke saath skip |
| 6.4 | Secrets AI ko kabhi nahi (D-21) | 🚫 | 6.1 ke saath skip |
| 6.5 | public-apis catalog as knowledge (D-22) | 🚫 | 6.1 ke saath skip |
| 6.6 | AI Log Doctor, risk gate, AI audit | 🚫 | 6.1 ke saath skip |
| 6.7 | Marketing site (landing, pricing, blog, ToS, SEO) | 🚫 | Turn 7: abhi skip. Billing nahi, pricing static hogi; baad mein |
| 6.8 | Hinglish / English i18n + dark/light switch | 🟡 | **Dark/light** ✅: header button (◐), `localStorage sc-theme`, default dark, CSS variable override (`public/js/ux.js`). **Language** 🟡: EN / हि button; sirf sidebar nav labels Hinglish mein (dictionary `ux.js`). Poora Hinglish translation (buttons, forms, messages) abhi pending |
| 6.9 | Wallpaper browser + blur | 🚫 | Turn 7: basics mein nahi |
| 6.10 | Fun Mode (confetti, tilt, sounds) | 🚫 | Turn 7: basics mein nahi. Reduced-motion ka CSS support skeleton mein hai |
| 6.11 | Command palette (Ctrl+K), onboarding, skeleton loaders | 🟡 | **Ctrl+K** ✅ (jsdom test: open, filter, Enter, Esc; pages + theme/language actions). **Skeleton** ✅ helper `window.scSkeleton(el, lines)` + `.sc-skeleton` CSS (abhi kisi page par laga nahi). **Onboarding** ⬜ |
| 6.12 | PWA + push | 🚫 | Turn 7: basics mein nahi (baad mein, Cloudflare HTTPS ke saath) |
| 6.13 | Revenue dashboard (MRR, ARR, churn) | 🚫 | Billing later phase mein |
| 6.14 | Docker + compose + CI tests | 🟡 | **Docker**: `Dockerfile` (node 22 slim, `npm ci --omit=dev`, `/health` healthcheck), `.dockerignore`, `docker-compose.yml` (panel-only; `/dev/kvm` optional). **CI**: `.github/workflows/ci.yml` (syntax check, panel start, `scripts/smoke-test.js`, admin UI check, docker build). **Verified**: prod-mode run (`npm ci --omit=dev` + `node app.js`), smoke 51/51. **Not verified**: `docker build` (sandbox mein docker nahi; CI job se verify hoga). Auto-update aur rollback 🚫 (turn 7 faisla) |
| 6.15 | Font upload, OS icons | ⬜ | Abhi nahi (OS icons `public/js/os-icons.js` mein pehle se hain) |

**Test tools (repo mein):**
- `scripts/smoke-test.js`: live panel par 51 checks (login, 2FA, sessions, API keys, expiry, suspend, bulk, webhooks, schedules, public pages). Run: `BASE=http://127.0.0.1:8080 DATA_DIR=./data ADMIN_PASSWORD=admin node scripts/smoke-test.js`.
- `scripts/check-admin-user-ui.sh`: admin/user UI check (34 checks).

---

## 9. Later / roadmap (⬜)

Multi-node cluster + node agent + circuit breaker + live migration + auto-placement (Master Phase 11) · storage VPS (HDD pool) · managed MongoDB / MySQL hosting · one-click apps · reseller / white-label · template store (Proxmox `.vma.zst` → qcow2) · plugin system.

---

## 10. Out of scope (🚫) — user ke faisle

| Cheez | Faisla |
|---|---|
| Windows RDP (Create RDP option) | 🚫 Cancel (user ka faisla, 29 Oct) — D-3 |
| Linux XRDP / Cloud PC (desktop in browser) | 🚫 D-26 |
| tmate | D-4 (sshx rakha hai) |
| Custom price per order | D-5 |
| Order record table | D-6 (Discord ticket hi record) |
| Owner remote support + telemetry | D-23 |
| "Pi S" product | D-23 |
| Minecraft / game-server hosting | Master spec out-of-scope |
| LXC container ko "VPS" bana kar bechna | Master spec HARD RULE |
| Hidden backdoor, magic password, license bypass | Standing rule |

---

## 11. Known issues / limits (abhi)

1. ~~Edit route 200 deta hai, bhale cloud-init seed na bane~~ ✅ fix ho gaya (warning dikhta hai).
2. Sandbox mein: `/dev/kvm` nahi, QEMU nahi, `genisoimage` nahi, template download network par depend karta hai. Ye sab user ke Codespaces / real server par test hoga.
3. Server restart par session memory store reset ho jata hai (login dobara karna padega). Batch 3 mein persistent session store.
4. Default admin `admin/admin` (installer Enter par) — security risk hai (D-14). User ne ye rakhne ko kaha hai; baad mein badal sakte hain.
5. `HVM-1.rar` ka extension galat hai (asli ZIP hai). Archive ko chheda nahi gaya (Analyse-File read-only hai).

---

## 12. User ke liye Codespaces test guide

```bash
git clone -b arena/1bed8e0c-starcloud-vm https://github.com/kingslayer76/StarCloud-VM.git
cd StarCloud-VM
sudo bash installer.sh
```

Installer ka menu: `1` install, `2` uninstall, `3` upgrade, `4` start, `5` stop, `6` restart (flags: `--start`, `--stop`, `--restart`, `--status`). Options ke saath (jaise `--yes`) menu nahi aata. Upgrade: `git pull` (fast-forward) + packages + restart; admin account, database, VMs aur OS images nahi chhedta. Uninstall: panel band karke service hatata hai; database/.env aur VM disks sirf tab hatate hain jab aap `y` likhein.

Panel control (install ke baad): `sudo bash installer.sh --status` (chal raha hai ya nahi), `sudo bash installer.sh --start`, `sudo bash installer.sh --stop`. Server restart ke baad panel phir se chalane ke liye `sudo bash installer.sh --start`. Panel log: `logs/panel.log`.

OS images (17) install ke baad background mein download hoti hain (`logs/os-images.log` mein progress; installer wait nahi karta). Installer terminal par sirf StarCloud logo aur step ka status dikhayega (raw output `logs/install.log` mein jayega; `--verbose` se sab screen par). Last mein summary box mein Panel URL aayega (Codespaces mein `https://<codespace>-8080.app.github.dev/login`). Ports tab mein port 8080 ko Public karein agar browser se khulna band ho.

Installer admin username/password puchega. Enter dabane par `admin` / `admin` rahega (test ke liye). Phir:

1. Browser mein panel kholen, login karein.
2. **Admin → Operations** page: KVM status dikhna chahiye (Codespaces par aksar KVM nahi hota).
3. **Create VM**: ek hi switch **KVM On / Off** dikhna chahiye (state text On/Off). Host par KVM na ho to switch locked OFF: ek click par warning, teesri click par permanent-block notice.
4. **Maintenance mode**, **Audit log** (CSV download), **File manager** (koi VM ho to) check karein.
5. Feedback mein batayein: kaun sa step fail hua, screenshot ke saath.

---

## 13. Questions jo user se pending hain

| # | Sawaal | Kyon | Jawab (user, 2026-10-29) |
|---|---|---|---|
| Q1 | Invoices / GST chahiye? | Master spec §9 | **Abhi nahi.** Invoice page skip. Baad mein (Phase 7 ke saath) decide. Note: GST invoice ke liye sale record chahiye, jo "order record table NAHI" rule se takrata hai. Woh tab decide hoga. |
| Q2 | Bot Hosting product mein ready templates (Discord.py, Discord.js, Node.js, Python)? | Ye panel ka Discord bot nahi. Customer ke apne bot ka environment hai. | **Koi template nahi.** Customer khud setup karega. |
| Q3 | Bot Hosting (LXD containers) ka poora product build karna hai? | Master spec §1.1B, scope confirm nahi tha | **Baad mein.** Pehle VPS/VDS poora karein. Bot Hosting scope abhi pending list mein rahega. |

---

## 14. Bug round (26 Oct 2026) — kya theek hua

| # | Bug | Fix | Test |
|---|---|---|---|
| B-1 | `POST /api/login` mein password object/array ya missing ho to request hang ho jati thi (bcrypt callback mein throw) | Sirf string accept; missing par 400 | Live: missing 400, object 400 (pehle 000/hang) |
| B-2 | Login par brute force limit nahi tha | 10 galat password / IP+username / 15 min → 429 | Live: 11th attempt 429; doosra user 401 |
| B-3 | Password change mein object input se hang | String check | Live: 400 |
| B-4 | Admin user create mein koi validation nahi (weak password, free-text role) | Signup jaise username rule, password ≥ 6, role sirf user/admin | Live: 400 cases; 200 valid |
| B-5 | Default admin (id 1) disable ho sakta tha → admin lockout | 400 | Live: 400 |
| B-6 | Admin khud ko demote/disable kar sakta tha → lockout | 400 | Live: 400 |
| B-7 | Admin apna account delete kar sakta tha | 400 | Live: 400 |
| B-8 | User delete par uske VMs orphan ho jaate the | Agar user ke VM hain to 409, pehle VM move/delete karein | Live: 409 with VM; 200 without |
| B-9 | Custom template URL `file://` ya kuch bhi ho sakta tha | Sirf http(s) | Live: 400 |
| B-10 | Views mein `<%- JSON.stringify() %>` script ke andar: `</script>` inject ho sakta tha | `<` ko `\u003c` se escape (9 jagah) | EJS compile 31/31; VM console/ssh/files/bootlog pages 200 |

Admin UI check: 34 passed, 0 failed. Route smoke: admin pages 200, no FATAL.

## 15. Abhi kitna baaki hai (honest count)

| Batch | Done | Baaki | Note |
|---|---|---|---|
| 0 | poora | 0 | |
| 1 | 30 items ✅ + 4 🟡 | ~6 (3.2 list) + 4 partial | Real KVM host par test baaki |
| 2 | 2 (boot log, /health + /metrics) | 14 | |
| 3 | 0 | 15 | 2FA, API keys, guest agent, noVNC, sshx … |
| 4 | 0 | 4 | Invoice/GST skip (sales < threshold, CA se confirm) |
| 5 | 1 (LXD badge) | 11 | VDS, bot hosting, API, webhooks, cron |
| 6 | 4 (Ctrl+K, dark/light, skeleton helper, Docker+CI) + partial Hinglish | ~5 (onboarding, poora Hinglish, font upload, OS icons, CI verify) | AI, site, PWA, Fun Mode, auto-update: turn 7 mein skip |
| Later | 0 | ~10 | Multi-node cluster, storage VPS, … |

Approx: lagbhag 33 done, lagbhag 80 baaki (Batch 1 ke 4 partial + Later ke sath). Ye ek hi turn mein poora nahi ho sakta; har batch ko alag, testable round mein karna hoga.

Real hardware par verify baaki: real VM boot (KVM), cloud-init SSH login, OS image download, installer systemd par real VPS, Cloudflare tunnel.

## 15b. Turn 6 — kya bana aur kya test hua (honest)

**Code mein aaya aur API level par test hua (54 checks, fresh DB, sab pass):**
- Login: 400 / 401 / 429 edge cases; 2FA on hone par password ke baad `need_2fa`; TOTP aur backup code login; backup code ek hi baar chalta hai.
- 2FA setup / enable / disable, sessions list aur revoke, admin revoke-sessions.
- API keys (`sc_` + 48 hex, sirf hash store) aur `/api/v1/vms` (Bearer). Customer ko sirf apni VMs dikhti hain.
- Expiry set / clear, suspend (reason zaroori), suspended VM start par 403, unsuspend, bulk (suspend / unsuspend / unknown action).
- Webhook: HMAC signed test delivery receiver par pahunchi. Bad URL 400. Schedule validation.
- `/api/status`, `/status`, `/security`, `/admin/lifecycle` 200. Cross-site POST (Origin mismatch) 403.
- `scripts/check-admin-user-ui.sh`: 34 pass, 0 fail.
- Coupons code poora hata diya gaya (Batch 4 scope).

**Code mein hai, lekin test NAHI hua (agle step mein):**
- Expiry job ka auto-suspend (5 min tick), watchdog (desired_state=running wali VM restart), status sampling loop, host alerts (RAM/disk threshold).
- Webhook retries (0/5/30 s), schedule ka actual run.
- Snapshot create / restore / delete real qcow2 par (sandbox mein `qemu-img` nahi hai, isliye create 500 "spawn qemu-img ENOENT" deta hai, jo clean error hai).
- Backup (offline copy) aur restore.
- Browser par naye pages (`/security`, `/status`, `/admin/lifecycle`) ka UI behaviour.
- Login page ka 2FA second field browser mein.

**Batch 1 (qemu-img):** `resizeDisk`, `createCloudInitSeed` aur reinstall ka resize ab async `execFilePromise` use karte hain. `probeQemuCpuNames` (boot par ek baar, 8 s timeout) abhi sync hai.

**Batch 3 baaki:** CSRF origin guard (basic, done), admin reset link, impersonation check, guest agent, noVNC, sshx, TOTP ka admin reset.
**Batch 5 baaki:** VDS, bot hosting, public `/api/v1` expansion.
**Batch 6 (turn 7 faisle):** AI, site, PWA, Fun Mode skip. Baaki: poora Hinglish, onboarding, font upload, Docker build ko CI par verify.

## Appendix A — Faisle (D-list, purani docs se preserve)

| # | Faisla |
|---|---|
| D-1 | Saari features ek hi install me; P0/P1/MVP ka split nahi |
| D-3 | RDP / Windows / Linux XRDP — sab scope se bahar (D-26 me XRDP bhi confirm hata) |
| D-4 | tmate hatao, **sshx** rakho |
| D-5 | "Custom price per order" hatao |
| D-6 | "Order record" table hatao; Discord ticket hi record |
| D-7 | Coupons aur giveaway codes **VM management** section me |
| D-8 | HKVM → **StarCloud**, "hopingboyz" → **KingSlayer** |
| D-9 | Single public IPv4 + har VM ko alag port block |
| D-10 | AI assistant website me built-in |
| D-11 | Custom CPU model har VPS/VDS create form me (same HKVM style/animation) |
| D-12 | Nested KVM: host par KVM ho to default ON + toggle; KVM na ho to VPS create block (round 3 me single KVM switch bana) |
| D-13 | Installer KVM auto-detect karega |
| D-14 | Default admin `admin/admin` accept (baad me badlenge) — security risk hai |
| D-15 | VM ka password admin khud dale; template default nahi |
| D-16 | Webhook ek setting, default khali |
| D-17 | File manager ADD |
| D-18 | IPv4 shared, port automatic allocate |
| D-19 | AI do tier: owner/admin poora website; customer sirf support + apna VM start/stop (confirm ke saath) |
| D-20 | AI provider = Google AI Studio ka free Gemini key, sirf `.env` me |
| D-21 | Customer passwords/secrets AI ko kabhi nahi |
| D-22 | `public-apis/public-apis` repo AI ka knowledge |
| D-23 | "Pi S" drop; owner remote support + telemetry bhi nahi |
| D-24 | VM password minimum 8 (baad mein hata diya: sirf required) |
| D-26 | XRDP / Linux desktop remote bhi hatao |

Standing rules: har jawab detail me; `Analyse-File/` me kabhi change nahi (ab hata diya gaya hai, git history mein hai); code packs se sirf ideas (license safe); koi hidden backdoor / magic password / license-bypass nahi.

## Appendix B — Round 3 faisle (KVM lock aur sidebar)

- "VPS" = wo server jispar panel install hai. Installer KVM check karta hai aur `data/install-kvm-report.json` likhta hai.
- KVM nahi to lock: KVM On/Off aur Nested KVM On/Off dono OFF, click par warning. Teesri click par PERMANENT BLOCK notice.
- KVM ya nested ON maangne par server 409 `KVM_BLOCKED` (create aur edit). KVM OFF wali VM bani rehti hai.
- Lock tab hatega jab `/dev/kvm` aur VT-x/AMD-V available hon.
- Sidebar: "Create VM" default; VPS/VDS alag options nahi. "Create RDP" cancel (RDP scope se bahar).
- Installer `STARCLOUD_DATA_DIR=./data` `.env` mein likhta hai (agar set nahi).
- Code: `public/js/kvm-lock.js`, `services/capabilities.js`, `app.js` (create/edit 409), `views/admin/vm-create.ejs`, `views/admin/vm-edit.ejs`.
