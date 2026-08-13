# Code Pet 🐾

A small 3D coding companion that grows as you log real development sessions.

![Code Pet dashboard](./public/screenshots/dashboard.png)

## What it does

- Choose one of seven elemental pets: Fire, Water, Ice, Grass, Cloud, Rock, or Earth.
- Log coding/building time from platforms such as VS Code, Claude, ChatGPT, Gemini, LeetCode, Cursor, and GitHub.
- Earn XP from logged minutes.
- Build streaks and receive milestone XP bonuses.
- Progress through 100 levels and 20 visual forms.
- See a GitHub-style contribution/activity grid.
- Rotate the 3D pet with drag gestures or use Front/Back/Left/Right/Top/Bottom views.
- Missed days cause streak decay and a small XP reduction.
- Rename the pet and reset its progress.
- Save progress locally in the browser with `localStorage`.

## Tech stack

- React
- Vite
- Three.js
- Plain CSS-in-JSX
- GitHub Pages deployment via GitHub Actions

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Then open the local URL printed by Vite.

Create a production build with:

```bash
npm run build
```

The production files are generated in `dist/`.

## Publish on GitHub Pages

1. Create a new public GitHub repository, for example `code-pet`.
2. Upload/push the contents of this folder to the repository's `main` branch.
3. Open **Settings → Pages** in the repository.
4. Under **Build and deployment**, select **GitHub Actions**.
5. Push to `main` (or manually run the `Deploy Code Pet to GitHub Pages` workflow).
6. GitHub Pages will publish the generated `dist/` site.

The Vite configuration uses a relative base path (`./`), so the app works when hosted under a repository path such as `https://YOUR-USERNAME.github.io/code-pet/`.

## Project structure

```text
code-pet/
├── .github/
│   └── workflows/
│       └── deploy.yml
├── public/
│   └── screenshots/
│       ├── dashboard.png
│       └── pet-picker.png
├── src/
│   ├── CodePetApp.jsx
│   └── main.jsx
├── .gitignore
├── index.html
├── package.json
├── vite.config.js
└── README.md
```

## Architecture notes

`src/CodePetApp.jsx` contains the current application in one intentionally portable React component file. The file includes the pet progression system, elemental configuration, procedural Three.js creature builder, 3D viewer, persistence, contribution grid, picker, dashboard, and styling.

The original prototype used an environment-specific `window.storage` API. For a normal public GitHub/Vite build, this repository version uses browser `localStorage` instead, so it works without a platform-specific storage runtime.

## Data and privacy

Pet progress is stored in the browser's local storage. No backend or account system is included in this repository.

## Screenshots

### Pet selection

![Pet selection](./public/screenshots/pet-picker.png)

### Dashboard

![Dashboard](./public/screenshots/dashboard.png)

## License

MIT — see [LICENSE](./LICENSE).
