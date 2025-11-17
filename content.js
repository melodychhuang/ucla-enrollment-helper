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

    .eh-class-container {
      margin-bottom: 16px;
      padding-bottom: 16px;
      border-bottom: 1px solid #e5e7eb;
    }

    .eh-class-container:last-child {
      border-bottom: none;
      margin-bottom: 0;
      padding-bottom: 0;
    }

    .eh-class-name {
      font-size: 13px;
      color: #1f2937;
      margin-bottom: 8px;
      font-weight: 600;
    }

    .eh-alternatives {
      margin-top: 8px;
      padding-left: 8px;
    }

    .eh-alt-title {
      font-size: 11px;
      color: #6b7280;
      font-weight: 600;
      margin-bottom: 6px;
    }

    .eh-alt-item {
      font-size: 10px;
      color: #4b5563;
      padding: 4px 0;
      padding-left: 8px;
      line-height: 1.4;
    }

    .eh-no-alt {
      font-size: 10px;
      color: #9ca3af;
      font-style: italic;
      margin-top: 4px;
      padding-left: 8px;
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

  // Find all crsLabel elements (they contain the subject area)
  const crsLabels = document.querySelectorAll('[id^="crsLabel"]');
  console.log(`Found ${crsLabels.length} crsLabel elements`);

  crsLabels.forEach((label, index) => {
    // Extract subject area from "Class 1: Statistics" -> "Statistics"
    const fullText = label.textContent.trim();
    const subjectArea = fullText.replace(/^Class\s+\d+:\s*/, '');
    console.log(`Class ${index + 1} subject area:`, subjectArea);

    // Find the class name (should be in a nearby element after the label)
    let className = '';
    let nextElement = label.nextElementSibling;

    // Search through next siblings to find the class name
    while (nextElement) {
      const text = nextElement.textContent.trim();
      // Look for pattern like "20- Introduction to Statistical Programming with R"
      if (text && /^\d+[-\s]/.test(text) && text.length > 10) {
        className = text;
        console.log(`Found class name:`, className);
        break;
      }
      nextElement = nextElement.nextElementSibling;
    }

    // If we didn't find it in siblings, try looking in the parent's next siblings
    if (!className) {
      let parentNext = label.parentElement?.nextElementSibling;
      while (parentNext && !className) {
        const text = parentNext.textContent.trim();
        if (text && /^\d+[-\s]/.test(text) && text.length > 10) {
          className = text.split('\n')[0].trim();
          console.log(`Found class name in parent's sibling:`, className);
          break;
        }
        parentNext = parentNext.nextElementSibling;
      }
    }

    // Extract alternatives
    const alternatives = extractAlternatives(label);

    if (className || subjectArea) {
      const fullClassName = className ? `${subjectArea} - ${className}` : subjectArea;
      classes.push({
        name: fullClassName,
        subjectArea: subjectArea,
        className: className,
        alternatives: alternatives
      });
    }
  });

  return classes;
}

function extractAlternatives(crsLabel) {
  const alternatives = [];

  // Look for alternative sections near this class
  // Try to find elements with "alt" or "alternative" in their id/class
  const container = crsLabel.closest('div[id], div[class]') || crsLabel.parentElement;

  if (container) {
    // Look for select elements or dropdowns
    const selects = container.querySelectorAll('select');
    selects.forEach(select => {
      const options = select.querySelectorAll('option');
      options.forEach(option => {
        const text = option.textContent.trim();
        if (text && text !== 'Select an alternative' && text !== '') {
          alternatives.push(text);
        }
      });
    });

    // Also look for visible alternative listings
    const altDivs = container.querySelectorAll('[id*="alt"], [class*="alt"]');
    altDivs.forEach(div => {
      const text = div.textContent.trim();
      if (text && text.length > 5 && !alternatives.includes(text)) {
        // Only add if it looks like a class description
        if (/^\d+[-\s]/.test(text) || text.includes('Lec')) {
          alternatives.push(text);
        }
      }
    });
  }

  console.log(`Found ${alternatives.length} alternatives`);
  return alternatives;
}

function displayResults(classes) {
  let html = '';

  if (classes.length === 0) {
    html = '<div class="eh-status">❌ No classes found</div>';
  } else {
    html += `<div class="eh-section">
      <div class="eh-section-title">📊 Detected ${classes.length} Classes</div>`;

    classes.forEach((cls, index) => {
      html += `<div class="eh-class-container">
        <div class="eh-class-name"><strong>${cls.name}</strong></div>`;

      if (cls.alternatives && cls.alternatives.length > 0) {
        html += `<div class="eh-alternatives">
          <div class="eh-alt-title">Alternatives (${cls.alternatives.length}):</div>`;

        cls.alternatives.forEach(alt => {
          html += `<div class="eh-alt-item">• ${alt}</div>`;
        });

        html += '</div>';
      } else {
        html += `<div class="eh-no-alt">No alternatives found</div>`;
      }

      html += '</div>';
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
