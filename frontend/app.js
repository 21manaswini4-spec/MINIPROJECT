const modeRadios = document.querySelectorAll('input[name="mode"]');
const linkInputRow = document.getElementById('link-input');
const screenshotInputRow = document.getElementById('screenshot-input');
const analyzeButton = document.getElementById('analyze-button');
const resultCard = document.getElementById('analysis-result');
const resultMode = document.getElementById('result-mode');
const resultLabel = document.getElementById('result-label');
const resultConfidence = document.getElementById('result-confidence');
const resultReason = document.getElementById('result-reason');
const resultTrigger = document.getElementById('result-trigger');
const feedbackForm = document.getElementById('feedback-form');
const feedbackList = document.getElementById('feedback-list');

let linkChart;
let screenshotChart;
let currentMode = 'link';

function setMode(mode) {
  currentMode = mode;
  if (mode === 'link') {
    linkInputRow.classList.remove('hidden');
    screenshotInputRow.classList.add('hidden');
  } else {
    linkInputRow.classList.add('hidden');
    screenshotInputRow.classList.remove('hidden');
  }
}

modeRadios.forEach((radio) => {
  radio.addEventListener('change', (event) => setMode(event.target.value));
});

async function analyze() {
  const url = document.getElementById('url-input').value.trim();
  const screenshotName = document.getElementById('screenshot-name-input').value.trim();

  if (currentMode === 'link') {
    if (!url) {
      alert('Please enter a URL to analyze.');
      return;
    }
    const response = await fetch('/api/analyze-link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    });
    const data = await response.json();
    showResult(data);
  } else {
    if (!screenshotName) {
      alert('Please enter a screenshot description or name.');
      return;
    }
    const formData = new FormData();
    formData.append('screenshotName', screenshotName);
    const response = await fetch('/api/analyze-screenshot', {
      method: 'POST',
      body: formData
    });
    const data = await response.json();
    showResult(data);
  }
  await refreshStats();
}

function showResult(data) {
  resultCard.classList.remove('hidden');
  resultMode.textContent = data.mode === 'link' ? 'Link Analysis' : 'Screenshot Analysis';
  resultLabel.textContent = data.label;
  resultLabel.style.color = data.label === 'danger' ? '#ff5c7a' : data.label === 'safe' ? '#6df0a5' : '#ffd469';
  resultConfidence.textContent = `${Math.round(data.confidence * 100)}%`;
  resultReason.textContent = data.reason || 'No reason available.';
  resultTrigger.textContent = data.triggerWarning || '';
}

async function refreshStats() {
  const response = await fetch('/api/stats');
  const stats = await response.json();
  const labelCounts = stats.labelCounts || {};
  const modeCounts = stats.modeCounts || {};

  updateChart(linkChart, [labelCounts.safe || 0, labelCounts.trustable || 0, labelCounts.danger || 0]);
  updateChart(screenshotChart, [modeCounts.screenshot || 0, modeCounts.link || 0, 0]);
}

function updateChart(chart, values) {
  if (!chart) return;
  chart.data.datasets[0].data = values;
  chart.update();
}

async function loadFeedback() {
  const response = await fetch('/api/feedback');
  const data = await response.json();
  renderFeedback(data.feedback || []);
}

function renderFeedback(feedback) {
  if (!feedback.length) {
    feedbackList.innerHTML = '<p>No feedback yet. Be the first to submit a review.</p>';
    return;
  }
  feedbackList.innerHTML = feedback.map(item => {
    const ratingClass = `rating-${item.rating}`;
    return `
      <div class="feedback-item">
        <strong>${item.url}</strong>
        <div>${item.message || 'No message provided.'}</div>
        <div class="feedback-rating ${ratingClass}">${item.rating.toUpperCase()}</div>
        <div class="hint">Submitted: ${new Date(item.createdAt).toLocaleString()}</div>
      </div>
    `;
  }).join('');
}

feedbackForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const url = document.getElementById('feedback-url').value.trim();
  const rating = document.getElementById('feedback-rating').value;
  const message = document.getElementById('feedback-message').value.trim();

  if (!url) {
    alert('Please enter a valid URL for feedback.');
    return;
  }

  await fetch('/api/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, rating, message })
  });

  document.getElementById('feedback-url').value = '';
  document.getElementById('feedback-message').value = '';
  await loadFeedback();
});

function createChart(context, labelText, labels, colors) {
  return new Chart(context, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data: [0, 0, 0],
        backgroundColor: colors,
        borderWidth: 0
      }]
    },
    options: {
      plugins: {
        legend: { position: 'bottom', labels: { color: '#d8e1f1' } },
        title: { display: true, text: labelText, color: '#f8fbff', font: { size: 16 } }
      }
    }
  });
}

function initCharts() {
  const linkCtx = document.getElementById('link-chart').getContext('2d');
  const screenshotCtx = document.getElementById('screenshot-chart').getContext('2d');

  linkChart = createChart(linkCtx, 'Link Analysis Labels', ['Safe', 'Trustable', 'Danger'], ['#6df0a5', '#ffd469', '#ff5c7a']);
  screenshotChart = createChart(screenshotCtx, 'Mode Breakdown', ['Screenshot Analyses', 'Link Analyses', 'Unused'], ['#2fb6ff', '#8cc3ff', '#34495e']);
}

analyzeButton.addEventListener('click', analyze);
initCharts();
refreshStats();
loadFeedback();
