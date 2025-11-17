console.log('🔥 UCLA Enrollment Helper v3.4 - Loaded 🔥');

const REFRESH_RATE = 1000;
const VALIDATION_CHECK_RATE = 500; // Check dropdown state every 500ms
let monitoring = false;
let monitorInterval = null;
let validationInterval = null;
let lastNotifiedSections = new Set();

setTimeout(init, 2000);

function init() {
  console.log('Initializing UCLA Enrollment Helper...');
  createUI();
  // Start monitoring dropdown state immediately
  startValidationMonitoring();
}

function startValidationMonitoring() {
  // Update UI with current dropdown state
  updateDropdownStatus();
  // Check every 500ms for changes
  validationInterval = setInterval(updateDropdownStatus, VALIDATION_CHECK_RATE);
}

function updateDropdownStatus() {
  if (monitoring) return; // Don't update if already monitoring

  const validation = validateAlternatesExpanded();

  let html = '';
  if (validation.totalAlternates === 0) {
    html = `<div class="eh-status">✅ No alternates on this page<br><br>Click "Start Monitor" to begin tracking</div>`;
  } else if (validation.allExpanded) {
    html = `<div class="eh-status" style="background: #d1fae5; color: #065f46;">
      ✅ All ${validation.totalAlternates} alternate dropdown(s) are expanded!<br><br>
      Click "Start Monitor" to begin tracking
    </div>`;
  } else {
    html = `<div class="eh-warning">
      ⚠️ <strong>Alternates Status:</strong> ${validation.expandedAlternates}/${validation.totalAlternates} expanded<br><br>
      Please click on all "X Alternate(s) for" links to expand them.<br><br>
      <small>The monitor will not start until all alternates are expanded.</small>
    </div>`;
  }

  updateContent(html);
}

function createUI() {
  const panel = document.createElement('div');
  panel.id = 'enrollment-helper-panel';
  panel.innerHTML = `
    <div class="eh-header">
      <div class="eh-title">⚡ UCLA Enrollment Helper</div>
      <button id="eh-toggle" class="eh-btn-primary">Start Monitor</button>
    </div>
    <div id="eh-content" class="eh-content">
      <div class="eh-status">Click "Start Monitor" to begin tracking open sections</div>
    </div>
  `;

  const style = document.createElement('style');
  style.textContent = `
    #enrollment-helper-panel {
      position: fixed;
      top: 20px;
      right: 20px;
      width: 400px;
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

    .eh-warning {
      padding: 12px;
      background: #fef3c7;
      border: 2px solid #f59e0b;
      border-radius: 8px;
      font-size: 13px;
      color: #92400e;
      margin-bottom: 12px;
    }

    .eh-section {
      margin-bottom: 16px;
      padding: 12px;
      background: #f9fafb;
      border-radius: 8px;
      border-left: 4px solid #2563eb;
    }

    .eh-section-title {
      font-size: 14px;
      font-weight: 700;
      color: #1f2937;
      margin-bottom: 8px;
    }

    .eh-class {
      font-size: 12px;
      padding: 8px;
      margin: 4px 0;
      color: #4b5563;
      background: white;
      border-radius: 6px;
    }

    .eh-class-name {
      font-weight: 600;
      color: #1f2937;
      margin-bottom: 4px;
    }

    .eh-section-info {
      font-size: 11px;
      color: #6b7280;
      margin-top: 4px;
    }

    .eh-open {
      color: #059669;
      font-weight: 600;
    }

    .eh-closed {
      color: #dc2626;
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
    lastNotifiedSections.clear();
    // Restart validation monitoring
    startValidationMonitoring();
  } else {
    // Check if all alternates dropdowns are opened before starting
    const validation = validateAlternatesExpanded();
    if (!validation.allExpanded) {
      updateContent(`
        <div class="eh-warning">
          ⚠️ <strong>Warning:</strong> Not all alternate dropdowns are expanded!<br><br>
          Found ${validation.totalAlternates} alternate section(s), but only ${validation.expandedAlternates} are expanded.<br><br>
          Please click on all "X Alternate(s) for" links to expand them before starting the monitor.
        </div>
        <div class="eh-status">Cannot start monitoring until all alternates are expanded</div>
      `);
      return; // Don't start monitoring
    }

    monitoring = true;
    btn.textContent = 'Stop Monitor';
    btn.classList.add('eh-btn-stop');
    // Stop validation monitoring while we're actively monitoring
    clearInterval(validationInterval);
    runAnalysis();
    monitorInterval = setInterval(runAnalysis, REFRESH_RATE);
  }
}

function validateAlternatesExpanded() {
  // Find all alternates toggle links
  const alternateToggles = document.querySelectorAll('[id^="altTog"]');
  const totalAlternates = alternateToggles.length;

  // Find all alternate panels and check if they're actually visible
  const alternatePanels = document.querySelectorAll('[id^="altPanel-"]');
  let expandedAlternates = 0;

  alternatePanels.forEach(panel => {
    // Check if panel is visible using multiple methods
    const isVisible = panel.offsetHeight > 0 ||
                     panel.offsetWidth > 0 ||
                     window.getComputedStyle(panel).display !== 'none';

    if (isVisible) {
      expandedAlternates++;
      console.log(`Panel ${panel.id} is VISIBLE`);
    } else {
      console.log(`Panel ${panel.id} is HIDDEN`);
    }
  });

  console.log(`Validation: ${expandedAlternates}/${totalAlternates} alternates expanded`);

  return {
    allExpanded: totalAlternates > 0 && totalAlternates === expandedAlternates,
    totalAlternates,
    expandedAlternates
  };
}

function runAnalysis() {
  console.log('=== RUNNING ANALYSIS ===');
  const classes = extractClasses();
  console.log('Extracted class data:', classes);
  displayResults(classes);
}

function extractClasses() {
  const classes = [];

  // Find all class panels - they typically have an id like "classRow_xxxxx"
  const classPanels = document.querySelectorAll('[id^="classRow_"]');

  console.log(`Found ${classPanels.length} class panels`);

  classPanels.forEach((panel, index) => {
    try {
      const classData = parseClassPanel(panel, index + 1);
      if (classData) {
        classes.push(classData);
      }
    } catch (error) {
      console.error(`Error parsing class panel ${index + 1}:`, error);
    }
  });

  return classes;
}

function parseClassPanel(panel, classNumber) {
  // Extract class name from the header
  const headerText = panel.innerText || '';

  // Try to find the subject area and course number + name
  // Format is typically: "Class X: Subject Area\n\nCOURSE_NUM - Course Name"
  const lines = headerText.split('\n').filter(line => line.trim());

  let subjectArea = '';
  let courseName = '';
  let fullCourseName = '';

  // Find "Class X: Subject Area" line
  const classHeaderMatch = headerText.match(/Class\s+\d+:\s+(.+?)(?:\n|$)/);
  if (classHeaderMatch) {
    subjectArea = classHeaderMatch[1].trim();
  }

  // Find course number and name (e.g., "20 - Introduction to Statistical Programming with R")
  const courseMatch = headerText.match(/\n(\w+)\s+-\s+(.+?)(?:\n|Final Exam:)/);
  if (courseMatch) {
    const courseNum = courseMatch[1];
    const courseTitle = courseMatch[2].trim();
    courseName = `${courseNum} - ${courseTitle}`;
    fullCourseName = `${subjectArea} ${courseName}`;
  } else {
    // Fallback: just use subject area
    fullCourseName = subjectArea;
  }

  console.log(`Class ${classNumber}: ${fullCourseName}`);

  // Parse all sections (lectures, discussions, labs)
  const sections = parseSections(panel);

  // Parse alternates
  const alternates = parseAlternates(panel);

  return {
    name: fullCourseName,
    subjectArea,
    courseName,
    sections,
    alternates
  };
}

function parseSections(panel) {
  const sections = [];

  // Find all rows in the section table
  const sectionRows = panel.querySelectorAll('tr[id^="sectionRow_"], tr[id^="lecRow_"], tr[id^="disRow_"], tr[id^="labRow_"]');

  sectionRows.forEach(row => {
    try {
      const cells = row.querySelectorAll('td');
      if (cells.length < 5) return;

      const sectionType = row.innerText.includes('Lec') ? 'Lecture' :
                         row.innerText.includes('Dis') ? 'Discussion' :
                         row.innerText.includes('Lab') ? 'Lab' : 'Section';

      const statusCell = cells[1] || cells[0];
      const statusText = statusCell.innerText.trim();
      const isOpen = statusText.includes('Open') || statusText.includes('Waitl');
      const enrollment = statusText;

      // Extract days and time
      const daysCell = Array.from(cells).find(cell => {
        const text = cell.innerText;
        return /[MTWRF]/.test(text) && text.length < 20;
      });

      const timeCell = Array.from(cells).find(cell => {
        const text = cell.innerText;
        return /\d{1,2}[ap]m-\d{1,2}[ap]m|\d{1,2}:\d{2}[ap]m/.test(text);
      });

      const days = daysCell ? daysCell.innerText.trim() : '';
      const time = timeCell ? timeCell.innerText.trim() : '';

      sections.push({
        type: sectionType,
        isOpen,
        enrollment,
        days,
        time,
        fullInfo: row.innerText.replace(/\n+/g, ' ').trim()
      });
    } catch (error) {
      console.error('Error parsing section row:', error);
    }
  });

  console.log(`  Found ${sections.length} sections`);
  return sections;
}

function parseAlternates(panel) {
  const alternates = [];

  // Find the alternate panel associated with this class
  const altPanel = panel.querySelector('[id^="altPanel-"]');
  if (!altPanel) {
    console.log('  No alternate panel found');
    return alternates;
  }

  // Check if the panel is expanded
  const isExpanded = altPanel.style.display === 'block' ||
                     altPanel.style.display === '' ||
                     !altPanel.style.display;

  if (!isExpanded) {
    console.log('  Alternate panel not expanded');
    return alternates;
  }

  // Find all alternate class rows within the panel
  const altClassPanels = altPanel.querySelectorAll('[id^="altClassRow_"]');

  console.log(`  Found ${altClassPanels.length} alternate classes`);

  altClassPanels.forEach((altClassPanel, idx) => {
    try {
      const altData = parseClassPanel(altClassPanel, idx + 1);
      if (altData) {
        alternates.push(altData);
      }
    } catch (error) {
      console.error('Error parsing alternate class:', error);
    }
  });

  return alternates;
}

function displayResults(classes) {
  let html = '';

  if (classes.length === 0) {
    html = '<div class="eh-status">❌ No classes found on this page</div>';
  } else {
    // Count open sections
    let openSections = [];

    classes.forEach(cls => {
      // Check main sections
      cls.sections.forEach(section => {
        if (section.isOpen) {
          openSections.push({
            className: cls.name,
            ...section
          });
        }
      });

      // Check alternates
      cls.alternates.forEach(alt => {
        alt.sections.forEach(section => {
          if (section.isOpen) {
            openSections.push({
              className: `${alt.name} (ALT)`,
              ...section
            });
          }
        });
      });
    });

    // Show open sections
    if (openSections.length > 0) {
      html += `<div class="eh-section">
        <div class="eh-section-title">🟢 ${openSections.length} OPEN Section(s)</div>`;

      openSections.forEach(section => {
        const key = `${section.className}-${section.days}-${section.time}`;

        // Check if this is newly opened
        if (!lastNotifiedSections.has(key)) {
          lastNotifiedSections.add(key);
          // Play notification sound and show browser notification
          notifyOpenSection(section);
        }

        html += `
          <div class="eh-class">
            <div class="eh-class-name">${section.className}</div>
            <div class="eh-section-info">
              <span class="eh-open">● OPEN</span> - ${section.type}
              ${section.days && section.time ? `<br>${section.days} ${section.time}` : ''}
              <br>${section.enrollment}
            </div>
          </div>`;
      });

      html += '</div>';
    }

    // Show summary
    html += `<div class="eh-section">
      <div class="eh-section-title">📊 Monitoring ${classes.length} Class(es)</div>`;

    classes.forEach(cls => {
      const totalSections = cls.sections.length;
      const totalAlternates = cls.alternates.length;
      const openCount = cls.sections.filter(s => s.isOpen).length;

      html += `
        <div class="eh-class">
          <div class="eh-class-name">${cls.name}</div>
          <div class="eh-section-info">
            ${totalSections} section(s), ${totalAlternates} alternate(s) | ${openCount} open
          </div>
        </div>`;
    });

    html += '</div>';
    html += `<div class="eh-status">🔄 Monitoring... (updates every ${REFRESH_RATE/1000}s)</div>`;
  }

  updateContent(html);
}

function notifyOpenSection(section) {
  // Play sound
  const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBTGH0fPTgjMGHm7A7+OZURE');
  audio.play().catch(e => console.log('Could not play sound:', e));

  // Show browser notification
  if (Notification.permission === 'granted') {
    new Notification('🎓 UCLA Enrollment Helper', {
      body: `OPEN: ${section.className}\n${section.days} ${section.time}`,
      icon: 'https://www.ucla.edu/favicon.ico',
      requireInteraction: true
    });
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission();
  }
}

function updateContent(html) {
  const content = document.getElementById('eh-content');
  if (content) content.innerHTML = html;
}

// Request notification permission on load
if (Notification.permission === 'default') {
  Notification.requestPermission();
}
