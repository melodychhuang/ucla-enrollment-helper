console.log('UCLA Enrollment Helper: Loaded');

const REFRESH_RATE = 1000;
let monitoring = false;
let monitorInterval = null;

setTimeout(init, 2000);

function init() {
  console.log('Initializing...');
  createUI();
}

function createUI() {
  const panel = document.createElement('div');
  panel.id = 'enrollment-helper-panel';
  panel.innerHTML = `
    <div class="eh-header">
      <div class="eh-title">⚡ Enrollment Helper</div>
      <button id="eh-toggle" class="eh-btn-primary">Start Monitor</button>
    </div>
    <div id="eh-content" class="eh-content">
      <div class="eh-status">Click "Start Monitor" to begin</div>
    </div>
  `;
  
  const style = document.createElement('style');
  style.textContent = `
    #enrollment-helper-panel {
      position: fixed;
      top: 20px;
      right: 20px;
      width: 380px;
      max-height: 90vh;
      background: white;
      border-radius: 12px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.15);
      z-index: 10000;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      overflow: hidden;
    }
    
    .eh-header {
      background: linear-gradient(135deg, #2563eb 0%, #7c3aed 100%);
      padding: 16px;
      color: white;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    
    .eh-title {
      font-size: 16px;
      font-weight: 700;
    }
    
    .eh-btn-primary {
      background: white;
      color: #2563eb;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
    }
    
    .eh-btn-primary:hover {
      transform: scale(1.05);
    }
    
    .eh-btn-stop {
      background: #ef4444 !important;
      color: white !important;
    }
    
    .eh-content {
      padding: 16px;
      max-height: calc(90vh - 60px);
      overflow-y: auto;
    }
    
    .eh-status {
      padding: 12px;
      background: #f3f4f6;
      border-radius: 8px;
      font-size: 13px;
      color: #6b7280;
      text-align: center;
    }
    
    .eh-section {
      margin-bottom: 16px;
      padding: 12px;
      background: #f9fafb;
      border-radius: 8px;
      border-left: 4px solid #2563eb;
    }
    
    .eh-section-title {
      font-size: 12px;
      font-weight: 700;
      color: #1f2937;
      margin-bottom: 8px;
    }
    
    .eh-class {
      font-size: 11px;
      padding: 6px 0;
      color: #4b5563;
      display: flex;
      justify-content: space-between;
    }
  `;
  
  document.head.appendChild(style);
  document.body.appendChild(panel);
  
  document.getElementById('eh-toggle').addEventListener('click', toggleMonitoring);
}

function toggleMonitoring() {
  const btn = document.getElementById('eh-toggle');
  
  if (monitoring) {
    monitoring = false;
    clearInterval(monitorInterval);
    btn.textContent = 'Start Monitor';
    btn.classList.remove('eh-btn-stop');
    updateContent('<div class="eh-status">Monitoring stopped</div>');
  } else {
    monitoring = true;
    btn.textContent = 'Stop Monitor';
    btn.classList.add('eh-btn-stop');
    runAnalysis();
    monitorInterval = setInterval(runAnalysis, REFRESH_RATE);
  }
}

function runAnalysis() {
  console.log('=== RUNNING ANALYSIS ===');
  const classes = extractClasses();
  console.log('Extracted classes:', classes);
  displayResults(classes);
}

function extractClasses() {
  const classes = [];
  const allText = document.body.innerText;
  const classMatches = allText.matchAll(/Class\s+\d+:\s+(.+)/g);
  
  for (const match of classMatches) {
    console.log('Found class:', match[1]);
    classes.push({ name: match[1], sections: [] });
  }
  
  return classes;
}

function displayResults(classes) {
  let html = '';
  
  if (classes.length === 0) {
    html = '<div class="eh-status">❌ No classes found</div>';
  } else {
    html += `<div class="eh-section">
      <div class="eh-section-title">📊 Detected ${classes.length} Classes</div>`;
    
    classes.forEach(cls => {
      html += `<div class="eh-class"><strong>${cls.name}</strong></div>`;
    });
    
    html += '</div>';
    html += '<div class="eh-status">🔄 Monitoring...</div>';
  }
  
  updateContent(html);
}

function updateContent(html) {
  const content = document.getElementById('eh-content');
  if (content) content.innerHTML = html;
}
