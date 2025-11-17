console.log('UCLA Enrollment Helper v3.0: Loaded');

const REFRESH_RATE = 1000;
const AUTO_EXPAND_DELAY = 500; // Delay between expanding each class
const MAX_EXPAND_RETRIES = 3;
let monitoring = false;
let monitorInterval = null;
let expandedClasses = new Set();
let expandAttempts = 0;

setTimeout(init, 2000);

function init() {
  console.log('Initializing UCLA Enrollment Helper...');

  // Auto-expand all class dropdowns on page load
  autoExpandAllClasses();

  // Also expand when page changes (mutations)
  observePageChanges();

  createUI();
}

function observePageChanges() {
  const observer = new MutationObserver((mutations) => {
    // When new content is added, try to expand any new class panels
    autoExpandAllClasses();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

function autoExpandAllClasses() {
  // Find all class toggle buttons - these typically have IDs starting with 'altTog'
  const toggleButtons = document.querySelectorAll('[id^="altTog"]');

  console.log(`Found ${toggleButtons.length} toggle buttons for classes`);

  if (toggleButtons.length === 0) {
    // Try alternative selectors
    findAndExpandAlternatives();
    return;
  }

  let expandedCount = 0;

  toggleButtons.forEach((button, index) => {
    const buttonId = button.id;

    // Check if this button's panel is already expanded
    const panelId = buttonId.replace('altTog', 'altPanel-');
    const panel = document.getElementById(panelId);

    // Check if already expanded (panel visible or button has aria-expanded="true")
    const isExpanded =
      (panel && panel.style.display !== 'none' && panel.offsetHeight > 0) ||
      button.getAttribute('aria-expanded') === 'true' ||
      button.classList.contains('expanded');

    if (!isExpanded && !expandedClasses.has(buttonId)) {
      // Delay clicking to avoid overwhelming the page
      setTimeout(() => {
        console.log(`Clicking toggle for class ${index + 1}: ${buttonId}`);
        button.click();
        expandedClasses.add(buttonId);

        // Scroll the panel into view after a short delay
        setTimeout(() => {
          const panel = document.getElementById(panelId);
          if (panel) {
            console.log(`Scroll to ${panelId}`);
            panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }, 300);
      }, index * AUTO_EXPAND_DELAY);

      expandedCount++;
    }
  });

  if (expandedCount > 0) {
    console.log(`Expanding ${expandedCount} new class panels`);
  }
}

function findAndExpandAlternatives() {
  // Alternative approach: look for any collapsible sections in class listings
  const alternatives = [
    // Look for buttons with class names commonly used for toggles
    'button[class*="toggle"]',
    'button[class*="expand"]',
    'a[class*="toggle"]',
    'div[class*="toggle"][role="button"]',
    // Look for elements with aria-expanded attribute
    '[aria-expanded="false"]',
    // Look for class-related containers
    '.class-panel button',
    '.enrollment-class button'
  ];

  alternatives.forEach(selector => {
    try {
      const elements = document.querySelectorAll(selector);
      if (elements.length > 0) {
        console.log(`Found ${elements.length} elements with selector: ${selector}`);

        elements.forEach((el, index) => {
          if (el.getAttribute('aria-expanded') === 'false') {
            setTimeout(() => {
              console.log(`Clicking alternative toggle ${index + 1}`);
              el.click();
            }, index * AUTO_EXPAND_DELAY);
          }
        });
      }
    } catch (e) {
      // Invalid selector, skip
    }
  });
}

function createUI() {
  const panel = document.createElement('div');
  panel.id = 'enrollment-helper-panel';
  panel.innerHTML = `
    <div class="eh-header">
      <div class="eh-title">⚡ Enrollment Helper</div>
      <button id="eh-toggle" class="eh-btn-primary">Start Monitor</button>
      <button id="eh-expand-all" class="eh-btn-secondary">Expand All</button>
    </div>
    <div id="eh-content" class="eh-content">
      <div class="eh-status">Click "Start Monitor" to begin monitoring</div>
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
      gap: 8px;
    }

    .eh-title {
      font-size: 16px;
      font-weight: 700;
      flex-grow: 1;
    }

    .eh-btn-primary, .eh-btn-secondary {
      background: white;
      color: #2563eb;
      border: none;
      padding: 8px 12px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
      white-space: nowrap;
    }

    .eh-btn-secondary {
      background: rgba(255, 255, 255, 0.2);
      color: white;
      border: 1px solid rgba(255, 255, 255, 0.5);
    }

    .eh-btn-primary:hover, .eh-btn-secondary:hover {
      transform: scale(1.05);
    }

    .eh-btn-stop {
      background: #ef4444 !important;
      color: white !important;
    }

    .eh-content {
      padding: 16px;
      max-height: calc(90vh - 80px);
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

    .eh-class-name {
      font-weight: 600;
      color: #1f2937;
    }

    .eh-section-item {
      font-size: 11px;
      padding: 4px 8px;
      margin: 4px 0;
      background: white;
      border-radius: 4px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .eh-badge {
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 600;
    }

    .eh-badge-open {
      background: #dcfce7;
      color: #16a34a;
    }

    .eh-badge-enrolled {
      background: #dbeafe;
      color: #2563eb;
    }

    .eh-badge-closed {
      background: #fee2e2;
      color: #dc2626;
    }
  `;

  document.head.appendChild(style);
  document.body.appendChild(panel);

  document.getElementById('eh-toggle').addEventListener('click', toggleMonitoring);
  document.getElementById('eh-expand-all').addEventListener('click', () => {
    expandedClasses.clear(); // Reset to force re-expansion
    autoExpandAllClasses();
  });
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
  const classData = extractClassData();
  console.log('Extracted class data:', classData);
  displayResults(classData);
}

function extractClassData() {
  const classes = [];
  const allText = document.body.innerText;

  // Pattern to match class information
  // Looking for patterns like "Class 1: Statistics 20" followed by section info
  const classPattern = /Class\s+(\d+):\s+(.+?)(?=Class\s+\d+:|$)/gs;

  let match;
  let classNum = 0;
  while ((match = classPattern.exec(allText)) !== null) {
    classNum++;
    const className = match[2].split('\n')[0].trim();
    console.log(`Found Class ${classNum}: ${className}`);

    const classText = match[0];
    const sections = parseSections(classText);

    classes.push({
      number: classNum,
      name: className,
      sections: sections
    });
  }

  console.log(`Total class pattern matches: ${classes.length}`);
  return classes;
}

function parseSections(classText) {
  const sections = [];

  // Pattern for different section types: Lec, Dis, Lab, Sem, etc.
  const sectionPattern = /(Lec|Dis|Lab|Sem|Tut|Wor)\s+(\S+)\s+-\s+([^(]+)\(([^)]+)\)/g;

  let match;
  let matchCount = 0;
  while ((match = sectionPattern.exec(classText)) !== null) {
    matchCount++;
    const [, type, number, timeLocation, status] = match;
    console.log(`Found ${type} ${number} - ${timeLocation.trim()} (${status})`);

    sections.push({
      type: type,
      number: number,
      timeLocation: timeLocation.trim(),
      status: status.trim()
    });
  }

  console.log(`parseSections: regex matched ${matchCount} times, found ${sections.length} sections`);

  // Also look for alternative section listings
  const alternatives = findAlternativeSections(classText);
  console.log(`Looking for alternatives in text of length: ${classText.length}`);

  if (alternatives.length > 0) {
    console.log(`Found ${alternatives.length} alternative sections`);
    sections.push(...alternatives);
  }

  return sections;
}

function findAlternativeSections(text) {
  const alternatives = [];

  // Look for "Alternative:" or similar markers
  const altPattern = /Alternative[s]?:\s*(.+?)(?=(?:Class\s+\d+:|Alternative[s]?:|$))/gis;

  let match;
  while ((match = altPattern.exec(text)) !== null) {
    const altText = match[1];
    const altSections = parseSections(altText);
    alternatives.push(...altSections);
  }

  return alternatives;
}

function displayResults(classData) {
  let html = '';

  if (classData.length === 0) {
    html = '<div class="eh-status">❌ No classes found</div>';
  } else {
    html += `<div class="eh-section">
      <div class="eh-section-title">📊 Monitoring ${classData.length} Classes</div>`;

    classData.forEach(cls => {
      html += `
        <div class="eh-class">
          <span class="eh-class-name">${cls.name}</span>
          <span style="color: #9ca3af; font-size: 10px;">${cls.sections.length} sections</span>
        </div>`;

      // Show section details
      cls.sections.forEach(section => {
        const statusClass = section.status.toLowerCase().includes('open') ? 'eh-badge-open' :
                           section.status.toLowerCase().includes('enroll') ? 'eh-badge-enrolled' :
                           'eh-badge-closed';

        html += `
          <div class="eh-section-item">
            <span>${section.type} ${section.number} - ${section.timeLocation}</span>
            <span class="eh-badge ${statusClass}">${section.status}</span>
          </div>`;
      });
    });

    html += '</div>';
    html += '<div class="eh-status">🔄 Monitoring for changes...</div>';
  }

  updateContent(html);
}

function updateContent(html) {
  const content = document.getElementById('eh-content');
  if (content) content.innerHTML = html;
}

// Re-run auto-expand periodically to catch any dynamically loaded content
setInterval(() => {
  if (expandAttempts < MAX_EXPAND_RETRIES) {
    autoExpandAllClasses();
    expandAttempts++;
  }
}, 3000); // Check every 3 seconds
