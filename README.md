# Git City

Walk through a public GitHub repository as a 3D city.

- Folders are districts, files are buildings
- Taller means more lines; a warm glow means changed within 30 days of the newest change
- Click a building for its purpose and history
- "Start tour" visits the README, entry points and busiest files

## Run it

You need [Node.js](https://nodejs.org) 20.12 or newer and [Git](https://git-scm.com).

```bash
cd git-city
npm install
npm start
```

Open http://localhost:3000, paste a repository link and press **Build city**.

### Written explanations (optional)

Without a key, descriptions come from the code and commit log. For AI explanations,
copy `.env.example` to `.env`, add your `ANTHROPIC_API_KEY` and restart. API use is billed.

## Controls

| Key | Action |
|---|---|
| W A S D | Walk |
| Q / E | Down / up |
| Drag | Look around |
| Click | Open a building |

## Limits

Reads the latest 300 commits and up to 3000 files, skipping binaries, build output and
files over 500 KB. Very large repositories may time out. Runs locally; add rate limiting
before hosting it publicly.

## Layout

```
server.js        web server and API
lib/repo.js      cloning, history, file stats
lib/explain.js   purpose and story for a file
public/          3D city and interface
```
## 📸 Preview

## 📸 Preview

![Git City Preview](<img width="1600" height="733" alt="gitcity" src="https://github.com/user-attachments/assets/87fbf63a-2ebf-48a5-9f9a-5d96b2b9bba2" />
)
