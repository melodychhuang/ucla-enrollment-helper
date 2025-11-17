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

  // Find all class rows in the study list
  const classRows = document.querySelectorAll('tr[data-ng-repeat*="class"]');

  classRows.forEach((row, index) => {
    const classData = extractClassData(row);
    if (classData) {
      console.log(`Found class ${index + 1}:`, classData);
      classes.push(classData);
    }
  });

  // Fallback: try text-based extraction if DOM parsing fails
  if (classes.length === 0) {
    const allText = document.body.innerText;
    const classMatches = allText.matchAll(/Class\s+\d+:\s+(.+)/g);

    for (const match of classMatches) {
      console.log('Found class (fallback):', match[1]);
      classes.push({ name: match[1], sections: [] });
    }
  }

  return classes;
}

function extractClassData(row) {
  try {
    // Extract class name/code
    const classNameEl = row.querySelector('.class-title, .classname, [class*="class"]');
    const className = classNameEl ? classNameEl.textContent.trim() : '';

    // Extract all sections for this class
    const sections = [];
    const sectionRows = row.querySelectorAll('.section-row, tr[data-ng-repeat*="section"]');

    sectionRows.forEach(secRow => {
      const section = extractSectionData(secRow);
      if (section) sections.push(section);
    });

    // Also check if the row itself contains section data
    if (sections.length === 0) {
      const section = extractSectionData(row);
      if (section) sections.push(section);
    }

    return {
      name: className,
      sections: sections
    };
  } catch (e) {
    console.error('Error extracting class data:', e);
    return null;
  }
}

function extractSectionData(row) {
  try {
    const text = row.textContent;

    // Extract section number
    const sectionMatch = text.match(/(?:Lec|Dis|Lab)\s*(\d+[A-Z]?)/i);
    const sectionNumber = sectionMatch ? sectionMatch[1] : '';

    // Extract type (Lecture, Discussion, Lab)
    const typeMatch = text.match(/(Lecture|Discussion|Lab|Lec|Dis)/i);
    const type = typeMatch ? typeMatch[1].substring(0, 3).toUpperCase() : 'LEC';

    // Extract days and times
    const schedule = extractSchedule(text);

    // Extract status (Open, Closed, Waitlist)
    const status = extractStatus(text);

    if (!schedule.days.length || !schedule.startTime) {
      return null; // Skip if no valid schedule
    }

    return {
      sectionNumber,
      type,
      schedule,
      status
    };
  } catch (e) {
    console.error('Error extracting section:', e);
    return null;
  }
}

function extractSchedule(text) {
  const schedule = {
    days: [],
    startTime: '',
    endTime: '',
    location: ''
  };

  // Extract days (M, T, W, R, F pattern)
  const dayPattern = /([MTWRF]+)\s+(\d{1,2}:\d{2}\s*[AP]M)\s*-\s*(\d{1,2}:\d{2}\s*[AP]M)/i;
  const match = text.match(dayPattern);

  if (match) {
    // Parse days: MTWRF -> ['M', 'T', 'W', 'R', 'F']
    const dayString = match[1].toUpperCase();
    schedule.days = dayString.split('').map(d => {
      if (d === 'R') return 'Th'; // Thursday
      if (d === 'T') return 'Tu'; // Tuesday
      if (d === 'M') return 'Mo';
      if (d === 'W') return 'We';
      if (d === 'F') return 'Fr';
      return d;
    });

    schedule.startTime = match[2];
    schedule.endTime = match[3];
  }

  // Extract location
  const locationMatch = text.match(/(?:Room|Bldg)\s*:?\s*([A-Z0-9\s]+)/i);
  if (locationMatch) {
    schedule.location = locationMatch[1].trim();
  }

  return schedule;
}

function extractStatus(text) {
  if (/open/i.test(text)) return 'Open';
  if (/waitl/i.test(text)) return 'Waitlist';
  if (/closed/i.test(text)) return 'Closed';
  return 'Unknown';
}

// ============== CONFLICT DETECTION ==============

function parseTime(timeStr) {
  // Convert "2:00 PM" to minutes since midnight
  const match = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!match) return null;

  let hours = parseInt(match[1]);
  const minutes = parseInt(match[2]);
  const period = match[3].toUpperCase();

  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;

  return hours * 60 + minutes;
}

function hasTimeConflict(section1, section2) {
  // Check if two sections have overlapping days
  const commonDays = section1.schedule.days.filter(day =>
    section2.schedule.days.includes(day)
  );

  if (commonDays.length === 0) return false; // No common days

  // Check time overlap
  const start1 = parseTime(section1.schedule.startTime);
  const end1 = parseTime(section1.schedule.endTime);
  const start2 = parseTime(section2.schedule.startTime);
  const end2 = parseTime(section2.schedule.endTime);

  if (!start1 || !end1 || !start2 || !end2) return false;

  // Times conflict if they overlap: start1 < end2 AND start2 < end1
  return start1 < end2 && start2 < end1;
}

function checkConflicts(classes) {
  const conflicts = [];

  for (let i = 0; i < classes.length; i++) {
    for (let j = i + 1; j < classes.length; j++) {
      const class1 = classes[i];
      const class2 = classes[j];

      // Check all section combinations
      class1.sections.forEach(sec1 => {
        class2.sections.forEach(sec2 => {
          if (hasTimeConflict(sec1, sec2)) {
            conflicts.push({
              class1: class1.name,
              section1: sec1,
              class2: class2.name,
              section2: sec2
            });
          }
        });
      });
    }
  }

  return conflicts;
}

function findValidCombinations(classes) {
  // Find all possible enrollment combinations without conflicts
  const validCombinations = [];

  // Generate all possible section combinations
  function generateCombinations(classIndex, currentCombination) {
    if (classIndex === classes.length) {
      // Check if this combination has no conflicts
      if (!hasAnyCombinationConflict(currentCombination)) {
        validCombinations.push([...currentCombination]);
      }
      return;
    }

    const currentClass = classes[classIndex];

    // Try each section of the current class
    currentClass.sections.forEach(section => {
      currentCombination.push({
        className: currentClass.name,
        section: section
      });

      generateCombinations(classIndex + 1, currentCombination);

      currentCombination.pop();
    });
  }

  function hasAnyCombinationConflict(combination) {
    for (let i = 0; i < combination.length; i++) {
      for (let j = i + 1; j < combination.length; j++) {
        if (hasTimeConflict(combination[i].section, combination[j].section)) {
          return true;
        }
      }
    }
    return false;
  }

  generateCombinations(0, []);
  return validCombinations;
}

function filterOpenSections(classes) {
  // Filter to only include open sections
  return classes.map(cls => ({
    ...cls,
    sections: cls.sections.filter(sec => sec.status === 'Open')
  })).filter(cls => cls.sections.length > 0); // Remove classes with no open sections
}

function displayResults(classes) {
  let html = '';

  if (classes.length === 0) {
    html = '<div class="eh-status">❌ No classes found. Make sure you\'re on the Class Planner page with classes in your study list.</div>';
  } else {
    // First, show all detected classes with their sections
    html += `<div class="eh-section">
      <div class="eh-section-title">📚 Study List (${classes.length} classes)</div>`;

    classes.forEach(cls => {
      html += `<div class="eh-class">
        <strong>${cls.name}</strong>
        <span style="color: #6b7280;">${cls.sections.length} sections</span>
      </div>`;
    });
    html += '</div>';

    // Filter to only open sections
    const openClasses = filterOpenSections(classes);

    if (openClasses.length === 0) {
      html += '<div class="eh-status" style="background: #fee2e2; color: #991b1b;">⚠️ No open sections available</div>';
    } else {
      // Show open sections
      html += `<div class="eh-section" style="border-left-color: #10b981;">
        <div class="eh-section-title">✅ Open Sections</div>`;

      openClasses.forEach(cls => {
        html += `<div style="margin-bottom: 8px;">
          <strong style="font-size: 11px;">${cls.name}</strong>`;

        cls.sections.forEach(sec => {
          const daysStr = sec.schedule.days.join(', ');
          html += `<div class="eh-class" style="padding-left: 12px; font-size: 10px;">
            ${sec.type} ${sec.sectionNumber}: ${daysStr} ${sec.schedule.startTime}-${sec.schedule.endTime}
          </div>`;
        });

        html += '</div>';
      });

      html += '</div>';

      // Find valid combinations
      const validCombos = findValidCombinations(openClasses);

      if (validCombos.length === 0) {
        html += '<div class="eh-status" style="background: #fef3c7; color: #92400e;">⚠️ No conflict-free combinations found with current open sections</div>';
      } else {
        // Show valid enrollment combinations
        html += `<div class="eh-section" style="border-left-color: #8b5cf6;">
          <div class="eh-section-title">🎯 Valid Enrollment Options (${validCombos.length})</div>
          <div style="font-size: 10px; color: #6b7280; margin-bottom: 8px;">
            These combinations have no time conflicts:
          </div>`;

        // Limit display to first 10 combinations to avoid clutter
        const displayLimit = Math.min(validCombos.length, 10);

        for (let i = 0; i < displayLimit; i++) {
          const combo = validCombos[i];
          html += `<div style="margin-bottom: 12px; padding: 8px; background: white; border-radius: 4px; border: 1px solid #e5e7eb;">
            <div style="font-weight: 600; font-size: 11px; margin-bottom: 4px; color: #8b5cf6;">Option ${i + 1}:</div>`;

          combo.forEach(item => {
            const sec = item.section;
            const daysStr = sec.schedule.days.join(',');
            html += `<div style="font-size: 10px; color: #374151; padding: 2px 0;">
              • ${item.className} - ${sec.type} ${sec.sectionNumber} (${daysStr} ${sec.schedule.startTime}-${sec.schedule.endTime})
            </div>`;
          });

          html += '</div>';
        }

        if (validCombos.length > displayLimit) {
          html += `<div style="font-size: 10px; color: #6b7280; text-align: center; margin-top: 8px;">
            + ${validCombos.length - displayLimit} more combinations available
          </div>`;
        }

        html += '</div>';
      }
    }

    html += '<div class="eh-status" style="background: #dbeafe; color: #1e40af;">🔄 Auto-refreshing...</div>';
  }

  updateContent(html);
}

function updateContent(html) {
  const content = document.getElementById('eh-content');
  if (content) content.innerHTML = html;
}
