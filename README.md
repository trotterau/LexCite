# LexCite — Deterministic AGLC4 Legal Reference Manager

**LexCite** is a free, source-available (non-commercial), 100% deterministic **Australian Guide to Legal Citation (4th ed)** (AGLC4) reference manager, desktop Studio, and Microsoft Word Add-in — built for law students and legal researchers on **macOS** and **Windows**.

Your library stays **100% local and private** in a single SQLite database (`~/.lexcite/lexcite.sqlite`).

## Features

- **124 AGLC4 Source Types** across Chapters 1–26 (Australian, UK, US, NZ, Canadian, EU, UN, Treaties, Legislation, Cases, Secondary Sources & Foreign Materials).
- **Magic Wand Smart Parser:** Paste raw case citations (`[2023] HCA 30`, AustLII/Jade headers, `(1992) 177 CLR 248`), legislation, DOIs, ISBNs, URLs, or APA/Chicago/MLA references — LexCite parses and enriches them automatically.
- **Deterministic Document Engine:** Automatic `Ibid`, `(n X)` cross-references, short-title definitions, same-author disambiguation, intra-footnote `at` repeats (r 1.4.6), and Section A–E Bibliographies (r 1.13).
- **AGLC4 Compliance Linter:** Audits your entire library or individual collections for missing required fields, retro MNCs, parallel citations, `v.`, `(No 2)` brackets, and 1st editions.
- **Microsoft Word Add-in:** Insert single or combined multi-authority footnotes (`+ Combine in fn`), auto-omit case names already in your Word sentence (r 2.1.15), refresh every footnote in one click, and generate your Section A–E Bibliography directly inside Word.
- **PDF Import & Reader:** Drop PDFs straight into LexCite to extract metadata, citations, and store local attachments.
- **Standard Exports:** JSON backup, BibTeX (`.bib`), RIS (`.ris`), and CSL-JSON.

---

## Download & Install

Go to [**Releases**](https://github.com/trotterau/lexcite/releases/latest) and download the package for your computer:

### macOS (`LexCite-macOS.zip`)
1. Download and unzip `LexCite-macOS.zip`.
2. Drag **`LexCite.app`** into your **Applications** folder (Node.js is bundled inside — no separate setup needed).
3. First launch: because the app is community-built and unsigned by an Apple Developer certificate, if macOS warns that it cannot be verified, open **System Settings → Privacy & Security** and click **Open Anyway** (or run `xattr -cr /Applications/LexCite.app` in Terminal).
4. **Optional — Microsoft Word Add-in:** Keep LexCite open and double-click **`Install for Microsoft Word.command`**, then open Microsoft Word → **Home → Add-ins → Developer Add-ins → LexCite AGLC4**.

### Windows (`LexCite-Windows-Setup.exe`)
1. Download and run **`LexCite-Windows-Setup.exe`** (complete standalone Windows app with Node.js bundled inside and automatic updates from GitHub Releases).
2. If Windows SmartScreen asks for confirmation on an unsigned installer, click **More info → Run anyway**.
3. **Optional — Microsoft Word Add-in:** Open LexCite, then inside the **Word** tab click **Install Word Add-in** (or run `Install for Microsoft Word.bat` from the release zip). Then open Microsoft Word → **Home → Add-ins → Shared Folder → LexCite AGLC4**.

---

## Running from Source (Developers)

Requires **Node.js `>= 22.5.0`** (zero npm dependencies for the core app):

```bash
git clone https://github.com/trotterau/lexcite.git
cd lexcite
npm start
```

Then open `http://localhost:38480` in your browser.

### Tests & AGLC4 Audit
```bash
npm test
npm run audit:aglc4
```

---

## Updates & Support

- **Automatic Updates:** LexCite checks [GitHub Releases](https://github.com/trotterau/lexcite/releases) automatically and notifies you when a new version is available (Windows updates install automatically via `electron-updater`; macOS links directly to the latest release). Your database at `~/.lexcite/lexcite.sqlite` is never overwritten.
- **Report a Bug / Request a Feature:** Click **LexCite · trotterau** at the bottom of the sidebar → **Report Bug / Send Error**, or open an issue at [github.com/trotterau/LexCite/issues](https://github.com/trotterau/LexCite/issues).

---

## Disclaimer

LexCite is an independent, free, source-available study tool created by **trotterau** and is **not affiliated with, endorsed by, or officially connected to** the Melbourne University Law Review Association or the editors of the *Australian Guide to Legal Citation (4th ed)* (AGLC4).

By downloading, installing, or using LexCite, you acknowledge that you do so **voluntarily and at your own discretion and risk**:

- **Verify your work:** Although LexCite is deterministically tested against AGLC4 rules, **you remain solely responsible for checking every citation, footnote, pinpoint, and bibliography** before submitting academic assignments, theses, or legal documents.
- **No warranty or liability:** LexCite is provided **"AS IS"** without warranty of any kind (see the [LexCite Non-Commercial License](LICENSE)). The author accepts no liability for any citation errors, academic or grade consequences, software defects, or data loss. Always keep independent backups of important documents and your library (`Export → LexCite Backup (.json)`).

---

Created by **trotterau** · Free for personal, academic, and non-commercial use ([License](LICENSE) — no resale or commercial use).
