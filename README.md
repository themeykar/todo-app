# Premium Glassmorphic To-Do Application Workspace

An ultra-modern, interactive, and responsive To-Do application built using a sleek dark theme, glassmorphic layout cards, animated metrics dashboards, and ES6 Javascript.

## Project Structure

```
/
├── index.html         # Core dashboard markup
├── styles.css         # Glassmorphic themes, responsive grids, and animations
├── app.js             # State coordination, calculations, search & filters
├── vite.config.js     # Vite configuration
├── package.json       # Project dependencies and script runner configurations
├── .gitignore         # Ignores dependencies and build folders
└── public/            # Static assets
```

## Running the Project

### Option A: Using Vite (Recommended)
This requires Node.js to be installed on your computer.

1. Install project dependencies:
   ```bash
   npm install
   ```
2. Start the local Vite development server:
   ```bash
   npm run dev
   ```
3. Open your browser and navigate to the address shown in your console (usually `http://localhost:3000`).

---

### Option B: Local Python Server Fallback
If you do not have Node.js or NPM installed locally, you can serve the project using Python:

1. Open your terminal in this directory and start the server:
   ```bash
   python3 -m http.server 8000
   ```
2. Open your browser and navigate to:
   ```
   http://localhost:8000
   ```
