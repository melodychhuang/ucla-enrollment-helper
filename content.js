console.log('🔥 UCLA Enrollment Helper v4.0 - Loaded 🔥');

const REFRESH_RATE = 1000;
let monitoring = false;
let monitorInterval = null;
let lastNotifiedSections = new Set();

setTimeout(init, 2000);

function init() {
  console.log('Initializing UCLA Enrollment Helper...');
  createUI();
  updateContent('<div class="eh-status">Ready! Click "Start Monitor" to begin tracking enrollment</div>');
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
      width: 420px;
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
      line-height: 1.4;
    }

    .eh-warning {
      padding: 12px;
      background: #fef3c7;
      border: 2px solid #f59e0b;
      border-radius: 8px;
      font-size: 13px;
      color: #92400e;
      margin-bottom: 12px;
      line-height: 1.4;
    }

    .eh-section {
      margin-bottom: 16px;
      padding: 12px;
      background: #f9fafb;
      border-radius: 8px;
      border-left: 4px solid #2563eb;
    }

    .eh-section-title {
      font-size: 13px;
      font-weight: 700;
      color: #1f2937;
      margin-bottom: 8px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .eh-class {
      font-size: 13px;
      padding: 8px;
      margin: 4px 0;
      color: #4b5563;
      background: white;
      border-radius: 6px;
      line-height: 1.4;
    }

    .eh-class-name {
      font-weight: 600;
      color: #1f2937;
      margin-bottom: 4px;
      font-size: 13px;
    }

    .eh-section-info {
      font-size: 13px;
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
  console.log('Extracted class data:', classes);
  displayResults(classes);
}

function extractClasses() {
  const classes = [];
  const processedClassNumbers = new Set();

  // Strategy: Find all elements that contain "Class X:" pattern in their text
  // Then find the parent container for that class
  const allElements = document.querySelectorAll('*');
  const classHeaders = [];

  allElements.forEach(el => {
    const text = el.textContent || '';
    // Look for "Class X: Subject" pattern where this element directly contains it
    if (/^Class\s+\d+:\s+\w/.test(text.trim()) && text.length < 200) {
      // Make sure it's a header element, not a huge container
      classHeaders.push(el);
    }
  });

  console.log(`Found ${classHeaders.length} class header elements via text search`);

  // Deduplicate and find the LARGEST parent container for each unique class
  classHeaders.forEach((header) => {
    try {
      // Extract class number to avoid duplicates
      const classNumMatch = header.textContent.match(/Class\s+(\d+):/);
      if (!classNumMatch) return;

      const classNum = classNumMatch[1];
      if (processedClassNumbers.has(classNum)) {
        console.log(`Skipping duplicate of Class ${classNum}`);
        return;
      }

      // Find the class-specific container by looking for IDs with specific patterns
      // Look for containers with IDs like: enrPanelDst-25488500, classRow_12345, courseItem, etc.
      let panel = header.parentElement;
      let classContainer = null;

      // Walk up the tree but stop at class-specific containers
      while (panel && panel !== document.body) {
        const id = panel.id || '';

        // Look for VERY specific class container patterns
        // These indicate specific class instances, not general containers
        if (id.match(/enrPanelDst-\d+/) ||
            id.match(/classRow_\d+/) ||
            id.match(/class-\d+/) ||
            id.match(/plannerClass\d+/) ||
            id.match(/courseItem/) ||
            id.match(/ctrl\d+_courseItem/)) {
          classContainer = panel;
          console.log(`Class ${classNum} - Found class container:`, id, `(${panel.offsetHeight}px tall)`);
          break;
        }

        // Don't go beyond these major containers - STOP and use current panel
        if (id === 'pageWrap' ||
            id === 'mainContent' ||
            id === 'studyList' ||
            id.includes('classPlanPanel') ||
            id.includes('MainContent')) {
          console.log(`Class ${classNum} - Stopped at major container:`, id, '- using parent before this');
          // Use the last valid panel before we hit the major container
          classContainer = panel.children[0] || panel;
          break;
        }

        panel = panel.parentElement;
      }

      // Fallback: if we didn't find a specific container, find the largest parent that's not too big
      if (!classContainer) {
        let parent = header.parentElement;
        let bestContainer = parent;
        while (parent && parent !== document.body && parent.offsetHeight < 3000) {
          bestContainer = parent;
          parent = parent.parentElement;
        }
        classContainer = bestContainer;
        console.log(`Class ${classNum} - Using best container as fallback:`, classContainer?.id || 'no-id', `(${classContainer?.offsetHeight}px tall)`);
      }

      console.log(`Class ${classNum} - Using panel:`, classContainer?.id || 'no-id', `(${classContainer?.offsetHeight}px tall)`);

      if (!classContainer) {
        console.log(`Class ${classNum} - No suitable container found, skipping`);
        return;
      }

      const classData = parseClassPanel(classContainer, parseInt(classNum));
      if (classData) {
        classes.push(classData);
        processedClassNumbers.add(classNum);
      }
    } catch (error) {
      console.error(`Error parsing class:`, error);
    }
  });

  console.log(`Extracted ${classes.length} unique classes`);
  return classes;
}

function parseClassPanel(panel, classNumber) {
  if (!panel) {
    console.log(`Class ${classNumber}: No panel found`);
    return null;
  }

  // Extract class name from the header
  const headerText = panel.innerText || panel.textContent || '';

  if (!headerText) {
    console.log(`Class ${classNumber}: No text in panel`);
    return null;
  }

  console.log(`Class ${classNumber} text preview:`, headerText.substring(0, 300));

  // Try to find the subject area and course number + name
  // Format is typically: "Class X: Subject Area\n\nCOURSE_NUM - Course Name"
  let subjectArea = '';
  let courseNum = '';
  let courseTitle = '';
  let fullCourseName = '';

  // Find "Class X: Subject Area" line
  const classHeaderMatch = headerText.match(/Class\s+\d+:\s+(.+?)(?:\n|$)/);
  if (classHeaderMatch) {
    subjectArea = classHeaderMatch[1].trim();
  }

  // Find course number and name (e.g., "20 - Introduction to Statistical Programming with R")
  // Look after the subject area line for pattern: COURSENUM - Course Name
  const courseMatch = headerText.match(/\n\s*([A-Z0-9]+)\s+-\s+(.+?)(?:\n|$)/i);
  if (courseMatch) {
    courseNum = courseMatch[1].trim();
    courseTitle = courseMatch[2].trim();
    // Format: "Subject Area COURSENUM - Course Name"
    fullCourseName = `${subjectArea} ${courseNum} - ${courseTitle}`;
  } else {
    // Fallback: just use subject area
    fullCourseName = subjectArea;
  }

  if (!fullCourseName) {
    console.log(`Class ${classNumber}: Could not parse class name`);
    return null;
  }

  console.log(`Class ${classNumber}: Parsed as "${fullCourseName}"`);

  // Parse all sections (lectures, discussions, labs)
  const sections = parseSections(panel);

  // Parse alternates
  const alternates = parseAlternates(panel);

  return {
    name: fullCourseName,
    subjectArea,
    courseNum,
    courseTitle,
    sections,
    alternates
  };
}

function parseSections(panel) {
  const sections = [];

  // Try multiple strategies to find section rows
  let sectionRows = panel.querySelectorAll('tr[id*="Row"], tr[id*="row"]');

  // Filter to only rows that look like section rows
  sectionRows = Array.from(sectionRows).filter(row => {
    const text = row.innerText || '';
    // Look for typical section indicators
    return /Lec|Dis|Lab|Sem|Tut/i.test(text) ||
           /Open|Closed|Waitl/i.test(text) ||
           /[MTWRF]/.test(text);
  });

  console.log(`  Found ${sectionRows.length} potential section rows`);

  sectionRows.forEach((row, idx) => {
    try {
      const cells = row.querySelectorAll('td');
      const rowText = row.innerText || row.textContent || '';

      if (cells.length < 3) {
        console.log(`  Row ${idx + 1}: Too few cells (${cells.length}), skipping`);
        return;
      }

      // Determine section type
      const sectionType = rowText.includes('Lec') ? 'Lecture' :
                         rowText.includes('Dis') ? 'Discussion' :
                         rowText.includes('Lab') ? 'Lab' :
                         rowText.includes('Sem') ? 'Seminar' :
                         rowText.includes('Tut') ? 'Tutorial' : 'Section';

      // Find status (Open/Closed/Waitlist)
      let isOpen = false;
      let enrollment = '';

      Array.from(cells).forEach(cell => {
        const cellText = cell.innerText || cell.textContent || '';
        if (/Open|Closed|Waitl/i.test(cellText)) {
          enrollment = cellText.trim();
          isOpen = /Open|Waitl/i.test(cellText);
        }
      });

      // Extract days and time
      const daysMatch = rowText.match(/\b([MTWRF]{1,5})\b/);
      const timeMatch = rowText.match(/(\d{1,2}(?::\d{2})?[ap]m-\d{1,2}(?::\d{2})?[ap]m)/i);

      const days = daysMatch ? daysMatch[1] : '';
      const time = timeMatch ? timeMatch[1] : '';

      if (enrollment || days || time) {
        sections.push({
          type: sectionType,
          isOpen,
          enrollment,
          days,
          time,
          fullInfo: rowText.replace(/\n+/g, ' ').trim()
        });
        console.log(`  Parsed section: ${sectionType} - ${days} ${time} - ${enrollment}`);
      }
    } catch (error) {
      console.error('Error parsing section row:', error);
    }
  });

  console.log(`  Extracted ${sections.length} sections`);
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

  // Parse all alternate class rows regardless of visibility
  // The data should already be in the DOM
  const altClassPanels = altPanel.querySelectorAll('[id^="altClassRow_"]');

  console.log(`  Found ${altClassPanels.length} alternate classes in DOM`);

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

// ===== SCHEDULE CONFLICT DETECTION =====

function parseTime(timeStr) {
  // Convert "10:00am" or "10am" to minutes since midnight
  const match = timeStr.toLowerCase().match(/(\d{1,2})(?::(\d{2}))?([ap]m)/);
  if (!match) return null;

  let hours = parseInt(match[1]);
  const minutes = parseInt(match[2] || '0');
  const period = match[3];

  if (period === 'pm' && hours !== 12) hours += 12;
  if (period === 'am' && hours === 12) hours = 0;

  return hours * 60 + minutes;
}

function hasTimeConflict(section1, section2) {
  // Check if two sections have conflicting times
  if (!section1.days || !section2.days || !section1.time || !section2.time) {
    return false; // Can't determine conflict without time/day info
  }

  // Check if they share any common days
  const days1 = section1.days.split('');
  const days2 = section2.days.split('');
  const commonDays = days1.filter(day => days2.includes(day));

  if (commonDays.length === 0) {
    return false; // No common days = no conflict
  }

  // Parse time ranges
  const time1Match = section1.time.match(/(.+?)-(.+)/);
  const time2Match = section2.time.match(/(.+?)-(.+)/);

  if (!time1Match || !time2Match) return false;

  const start1 = parseTime(time1Match[1]);
  const end1 = parseTime(time1Match[2]);
  const start2 = parseTime(time2Match[1]);
  const end2 = parseTime(time2Match[2]);

  if (start1 === null || end1 === null || start2 === null || end2 === null) {
    return false;
  }

  // Check for overlap: sections conflict if one starts before the other ends
  return !(end1 <= start2 || end2 <= start1);
}

function generateValidSchedules(classes) {
  // Generate all possible schedules and filter to non-conflicting ones
  if (classes.length === 0) return [];

  // For each class, we need to pick exactly one section (from main or alternates)
  // Build options: for each class, collect all possible sections to choose from
  const classOptions = classes.map(cls => {
    const options = [];

    // Add main class sections
    cls.sections.forEach(section => {
      options.push({
        className: cls.name,
        isAlternate: false,
        section: section
      });
    });

    // Add alternate sections
    cls.alternates.forEach(alt => {
      alt.sections.forEach(section => {
        options.push({
          className: `${alt.name} (ALT for ${cls.name})`,
          isAlternate: true,
          originalClass: cls.name,
          section: section
        });
      });
    });

    return {
      originalClass: cls.name,
      options: options
    };
  });

  // Generate all combinations (cartesian product)
  function cartesianProduct(arrays) {
    if (arrays.length === 0) return [[]];
    const [first, ...rest] = arrays;
    const restProduct = cartesianProduct(rest);
    return first.flatMap(item => restProduct.map(combo => [item, ...combo]));
  }

  const allCombinations = cartesianProduct(classOptions.map(co => co.options));

  // Filter to valid (non-conflicting) schedules
  const validSchedules = allCombinations.filter(combo => {
    // Check each pair of sections for conflicts
    for (let i = 0; i < combo.length; i++) {
      for (let j = i + 1; j < combo.length; j++) {
        if (hasTimeConflict(combo[i].section, combo[j].section)) {
          return false; // Found a conflict
        }
      }
    }
    return true; // No conflicts found
  });

  return validSchedules;
}

function displayResults(classes) {
  let html = '';

  if (classes.length === 0) {
    html = '<div class="eh-status">❌ No classes found on this page</div>';
  } else {
    // Generate all valid (non-conflicting) schedules
    const validSchedules = generateValidSchedules(classes);

    // Filter to only schedules where ALL sections are open
    const enrollableSchedules = validSchedules.filter(schedule => {
      return schedule.every(item => item.section.isOpen);
    });

    // Show enrollable schedules
    if (enrollableSchedules.length > 0) {
      html += `<div class="eh-section">
        <div class="eh-section-title">✅ ${enrollableSchedules.length} ENROLLABLE Schedule(s)</div>
        <div class="eh-section-info" style="margin-bottom: 12px; font-size: 12px; color: #6b7280;">
          These schedules have no time conflicts and all sections are open
        </div>`;

      enrollableSchedules.slice(0, 5).forEach((schedule, idx) => {
        // Create unique key for this schedule
        const scheduleKey = schedule.map(s => `${s.className}-${s.section.days}-${s.section.time}`).sort().join('|');

        // Check if this is a newly available schedule
        if (!lastNotifiedSections.has(scheduleKey)) {
          lastNotifiedSections.add(scheduleKey);
          notifyOpenSchedule(schedule, idx + 1);
        }

        html += `
          <div class="eh-class" style="background: #f0fdf4; border-left: 3px solid #10b981; margin-bottom: 12px;">
            <div class="eh-class-name" style="color: #059669; margin-bottom: 8px;">Option ${idx + 1}</div>`;

        schedule.forEach(item => {
          html += `
            <div style="margin-bottom: 6px; padding: 6px; background: white; border-radius: 4px;">
              <div style="font-weight: 600; font-size: 12px; color: #1f2937;">${item.className}</div>
              <div class="eh-section-info" style="font-size: 12px;">
                ${item.section.type} • ${item.section.days} ${item.section.time}
              </div>
            </div>`;
        });

        html += `</div>`;
      });

      if (enrollableSchedules.length > 5) {
        html += `<div class="eh-section-info" style="text-align: center; color: #6b7280; font-size: 12px;">
          ... and ${enrollableSchedules.length - 5} more option(s)
        </div>`;
      }

      html += '</div>';
    } else if (validSchedules.length > 0) {
      // Show valid schedules even if not all sections are open
      const partiallyOpenSchedules = validSchedules.filter(schedule => {
        return schedule.some(item => item.section.isOpen);
      }).slice(0, 3);

      if (partiallyOpenSchedules.length > 0) {
        html += `<div class="eh-section">
          <div class="eh-section-title">⏳ Waiting for Openings</div>
          <div class="eh-section-info" style="margin-bottom: 12px; font-size: 12px; color: #6b7280;">
            Valid schedules (no conflicts) but some sections are closed
          </div>`;

        partiallyOpenSchedules.forEach((schedule, idx) => {
          const openCount = schedule.filter(s => s.section.isOpen).length;
          const totalCount = schedule.length;

          html += `
            <div class="eh-class" style="margin-bottom: 12px;">
              <div class="eh-class-name" style="margin-bottom: 8px;">Option ${idx + 1} (${openCount}/${totalCount} open)</div>`;

          schedule.forEach(item => {
            const statusColor = item.section.isOpen ? '#10b981' : '#ef4444';
            const statusText = item.section.isOpen ? '● OPEN' : '● CLOSED';

            html += `
              <div style="margin-bottom: 6px; padding: 6px; background: white; border-radius: 4px;">
                <div style="font-weight: 600; font-size: 12px; color: #1f2937;">${item.className}</div>
                <div class="eh-section-info" style="font-size: 12px;">
                  <span style="color: ${statusColor}; font-weight: 600;">${statusText}</span> • ${item.section.type} • ${item.section.days} ${item.section.time}
                </div>
              </div>`;
          });

          html += `</div>`;
        });

        html += '</div>';
      }
    }

    // Show summary
    html += `<div class="eh-section">
      <div class="eh-section-title">📊 Analysis Summary</div>
      <div class="eh-section-info">
        Monitoring ${classes.length} class(es) with alternates<br>
        Found ${validSchedules.length} valid schedule(s) (no conflicts)<br>
        <span style="color: #10b981; font-weight: 600;">${enrollableSchedules.length} fully open and ready to enroll!</span>
      </div>
    </div>`;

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

function notifyOpenSchedule(schedule, optionNum) {
  // Play sound
  const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBTGH0fPTgjMGHm7A7+OZURE');
  audio.play().catch(e => console.log('Could not play sound:', e));

  // Show browser notification
  if (Notification.permission === 'granted') {
    const scheduleText = schedule.map(s => `${s.className.split(' (ALT')[0]}`).join(', ');
    new Notification('🎓 ENROLLABLE SCHEDULE AVAILABLE!', {
      body: `Option ${optionNum} is fully open!\n${scheduleText}`,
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
