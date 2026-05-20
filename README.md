# Fake Link Detection

This project is a full-stack fake link detection app with the following features:

- Analyze links and screenshots for safety, danger, or trustability
- Store sample dataset entries for fake link detection
- Show charts for both link analysis and screenshot mode
- Collect feedback from users and display feedback entries
- Trigger warning messages when a repeated link is analyzed

## Structure

- `backend/` - Express server and dataset storage
- `frontend/` - Static frontend files

## Run locally

1. Open a terminal and navigate to the backend folder:

```bash
cd "c:/Users/MR/Desktop/mini project/backend"
```

2. Install dependencies:

```bash
npm install
```

3. Start the backend server:

```bash
npm start
```

4. Open your browser at `http://localhost:4000`

## Features

- `Analyze with link` mode checks a URL against the sample dataset and heuristic rules.
- `Analyze with screenshot` mode simulates screenshot-based detection from a screenshot name.
- Charts update based on analysis history.
- Feedback is visible to all users and stored in `backend/data/feedback.json`.
