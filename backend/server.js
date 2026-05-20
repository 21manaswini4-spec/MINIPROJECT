const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const multer = require('multer');

const app = express();
const port = process.env.PORT || 4000;

const dataDir = path.join(__dirname, 'data');
const datasetPath = path.join(dataDir, 'fake_link_dataset.json');
const feedbackPath = path.join(dataDir, 'feedback.json');
const uploadsDir = path.join(__dirname, 'uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const upload = multer({ dest: uploadsDir });
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

function readJson(filePath, fallback) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(content);
  } catch (err) {
    return fallback;
  }
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

const dataset = readJson(datasetPath, [
  { "url": "http://login-secure.example.com", "label": "danger", "reason": "phishing login page with suspicious domain" },
  { "url": "https://trusted-bank.example.com", "label": "trustable", "reason": "known secure bank domain" },
  { "url": "http://free-gift.example.com", "label": "danger", "reason": "spam link offering free prizes" },
  { "url": "https://github.com", "label": "safe", "reason": "widely trusted code hosting site" },
  { "url": "https://secure-login.example.com", "label": "trustable", "reason": "secure login portal with HTTPS" },
  { "url": "http://cheap-software-downloads.example.com", "label": "danger", "reason": "malware distribution site" },
  { "url": "https://news.example.com", "label": "safe", "reason": "news source with no suspicious elements" },
  { "url": "https://verify-account.example.com", "label": "danger", "reason": "account verification scam page" },
  { "url": "https://shopping.example.com", "label": "safe", "reason": "legitimate shopping portal" },
  { "url": "https://trusted-support.example.com", "label": "trustable", "reason": "known support portal with secure certificate" }
]);

const feedbackStore = readJson(feedbackPath, []);
const analysisHistory = [];

function normalizeUrl(url) {
  return url.trim().toLowerCase();
}

function computeTriggerWarning(url) {
  const normalizedUrl = normalizeUrl(url);
  const matchingFeedback = feedbackStore.find(entry => normalizeUrl(entry.url) === normalizedUrl);
  if (matchingFeedback) {
    return `Trigger warning: previous user feedback marked this link as ${matchingFeedback.rating}.`;
  }

  const matchingDataset = dataset.find(entry => normalizedUrl.includes(normalizeUrl(entry.url)) || normalizeUrl(entry.url).includes(normalizedUrl));
  if (matchingDataset) {
    return `Trigger warning: dataset analysis previously classified this link as ${matchingDataset.label}.`;
  }

  return null;
}

function scoreLink(url) {
  const normalizedUrl = normalizeUrl(url);
  const datasetMatch = dataset.find(entry => normalizedUrl.includes(normalizeUrl(entry.url)) || normalizeUrl(entry.url).includes(normalizedUrl));
  if (datasetMatch) {
    return {
      label: datasetMatch.label,
      confidence: 0.95,
      reason: datasetMatch.reason,
      source: 'dataset'
    };
  }

  if (normalizedUrl.includes('login') || normalizedUrl.includes('verify') || normalizedUrl.includes('secure') || normalizedUrl.includes('account')) {
    return {
      label: 'danger',
      confidence: 0.7,
      reason: 'contains suspicious login or verification keywords',
      source: 'heuristic'
    };
  }

  if (normalizedUrl.includes('free') || normalizedUrl.includes('gift') || normalizedUrl.includes('download')) {
    return {
      label: 'danger',
      confidence: 0.8,
      reason: 'contains offer or download keywords often used by scams',
      source: 'heuristic'
    };
  }

  if (normalizedUrl.includes('https://') || normalizedUrl.includes('github') || normalizedUrl.includes('news') || normalizedUrl.includes('shopping')) {
    return {
      label: 'safe',
      confidence: 0.85,
      reason: 'trusted or common domain pattern detected',
      source: 'heuristic'
    };
  }

  return {
    label: 'trustable',
    confidence: 0.6,
    reason: 'no obvious danger indicators were detected',
    source: 'heuristic'
  };
}

function scoreScreenshot(data) {
  const normalized = data.trim().toLowerCase();
  if (normalized.includes('phish') || normalized.includes('login') || normalized.includes('verify') || normalized.includes('smtp') || normalized.includes('account')) {
    return {
      label: 'danger',
      confidence: 0.75,
      reason: 'screenshot description contains suspicious content',
      source: 'screenshot-heuristic'
    };
  }

  if (normalized.includes('trusted') || normalized.includes('official') || normalized.includes('secure')) {
    return {
      label: 'trustable',
      confidence: 0.78,
      reason: 'screenshot description suggests a trustworthy page',
      source: 'screenshot-heuristic'
    };
  }

  return {
    label: 'safe',
    confidence: 0.62,
    reason: 'screenshot appears normal with no immediate suspicious signs',
    source: 'screenshot-heuristic'
  };
}

app.get('/api/dataset', (req, res) => {
  res.json({ dataset });
});

app.get('/api/feedback', (req, res) => {
  res.json({ feedback: feedbackStore });
});

app.get('/api/stats', (req, res) => {
  const labelCounts = analysisHistory.reduce((acc, item) => {
    acc[item.label] = (acc[item.label] || 0) + 1;
    return acc;
  }, {});
  const modeCounts = analysisHistory.reduce((acc, item) => {
    acc[item.mode] = (acc[item.mode] || 0) + 1;
    return acc;
  }, {});

  res.json({ labelCounts, modeCounts, totalAnalyses: analysisHistory.length });
});

app.post('/api/analyze-link', (req, res) => {
  const { url } = req.body;
  if (!url || url.trim().length === 0) {
    return res.status(400).json({ error: 'A URL is required for link analysis.' });
  }

  const result = scoreLink(url);
  const trigger = computeTriggerWarning(url);
  analysisHistory.push({ mode: 'link', label: result.label, url, timestamp: Date.now() });

  res.json({
    mode: 'link',
    url,
    label: result.label,
    confidence: result.confidence,
    reason: result.reason,
    triggerWarning: trigger
  });
});

app.post('/api/analyze-screenshot', upload.single('screenshot'), (req, res) => {
  const screenshotName = req.body.screenshotName || (req.file ? req.file.originalname : 'uploaded screenshot');
  if (!screenshotName || screenshotName.trim().length === 0) {
    return res.status(400).json({ error: 'A screenshot name or file is required for screenshot analysis.' });
  }

  const result = scoreScreenshot(screenshotName);
  analysisHistory.push({ mode: 'screenshot', label: result.label, screenshotName, timestamp: Date.now() });

  res.json({
    mode: 'screenshot',
    screenshotName,
    label: result.label,
    confidence: result.confidence,
    reason: result.reason
  });
});

app.post('/api/feedback', (req, res) => {
  const { url, message, rating } = req.body;
  if (!url || url.trim().length === 0 || !rating) {
    return res.status(400).json({ error: 'Feedback must include a URL and rating.' });
  }

  const newEntry = {
    id: Date.now(),
    url: url.trim(),
    message: message ? message.trim() : '',
    rating,
    createdAt: new Date().toISOString()
  };

  feedbackStore.unshift(newEntry);
  writeJson(feedbackPath, feedbackStore);

  res.json({ success: true, feedback: newEntry });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.listen(port, () => {
  console.log(`Fake Link Detection backend running on http://localhost:${port}`);
});
