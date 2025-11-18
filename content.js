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

async function runAnalysis() {
  console.log('=== RUNNING ANALYSIS ===');

  // First, expand all alternates
  await expandAllAlternates();

  const classes = extractClasses();
  console.log('Extracted classes:', classes);
  displayResults(classes);
}

async function expandAllAlternates() {
  // Find all alternate toggle buttons (id starts with "altTog")
  const altButtons = Array.from(document.querySelectorAll('button[id^="altTog"]'));
  console.log(`Found ${altButtons.length} alternate toggle buttons`);

  for (const btn of altButtons) {
    // Check if button is showing "+" icon (collapsed)
    const plusIcon = btn.querySelector('.icon-plus');
    if (plusIcon) {
      console.log(`Expanding alternates: ${btn.id}`);
      btn.click();
      // Wait a bit for the alternates to expand
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
}

function getSubjectCode(subjectName) {
  // Convert full subject names to UCLA department codes
  const subjectMap = {
    'Statistics': 'STATS',
    'Mathematics': 'MATH',
    'Computer Science': 'COM SCI',
    'Economics': 'ECON',
    'Clusters': 'CLUSTER',
    'Aerospace Studies': 'AERO ST',
    'English': 'ENGL',
    'History': 'HIST',
    'Physics': 'PHYSICS',
    'Chemistry': 'CHEM',
    'Biology': 'LIFESCI'
    // Add more as needed
  };

  // Return the mapped code, or if not found, use the first word
  if (subjectMap[subjectName]) {
    return subjectMap[subjectName];
  }

  // For unmapped subjects, try to use first word or first letter
  const firstWord = subjectName.split(' ')[0];
  return firstWord.length > 3 ? firstWord.toUpperCase() : subjectName.substring(0, 1).toUpperCase();
}

function extractClasses() {
  // Extract TWO separate lists:
  // 1. Study List (enrolled - fixed constraints)
  // 2. Plan (available sections - options to choose from)

  const enrolledClasses = []; // From Study List - these are fixed
  const planClasses = []; // From Plan - these have alternatives

  // Build a map of class indices to class names FIRST
  const classNameMap = new Map();

  // Class names are in <p> tags with IDs like "crsLabel..."
  // Find all paragraphs with "Class X:" or "Alternate X:" pattern
  const allParagraphs = document.querySelectorAll('p[id^="crsLabel"]');
  console.log(`Found ${allParagraphs.length} class label paragraphs`);

  allParagraphs.forEach((p, index) => {
    const text = p.textContent;

    // Match both "Class X:" and "Alternate X:"
    const classMatch = text.match(/Class\s+(\d+):\s+(.+)/);
    const altMatch = text.match(/Alternate\s+(\d+):\s+(.+)/);
    const match = classMatch || altMatch;

    if (match) {
      const itemNum = match[1]; // "1", "2", etc
      const subject = match[2]; // "Statistics", "Mathematics", etc

      // Get the next sibling paragraph which should have the course number
      const nextP = p.nextElementSibling;
      if (nextP && nextP.tagName === 'P') {
        const courseText = nextP.textContent;
        // Pattern: "20 - Introduction to..." or "A - Course Name" or just "A"
        // Match either numbers (20, 32B) or standalone letters (A, M)
        const courseMatch = courseText.match(/^([A-Z]|\d{1,3}[A-Z]?)\s*[-–—]/);

        if (courseMatch) {
          const courseNumber = courseMatch[1];
          // Create class code: subject abbreviation + number
          const subjectCode = getSubjectCode(subject);
          const className = `${subjectCode} ${courseNumber}`;

          // For alternates, we need to find the row ID differently
          // Look for the parent container's ID or the row ID
          const rowId = p.id.replace('crsLabel', '');
          classNameMap.set(rowId, className);

          if (altMatch) {
            console.log(`Map: Alternate ${itemNum} (${rowId}) → ${className}`);
          } else {
            // Also map using indices 0, 2, 4, 6... for regular classes
            const idx = (parseInt(itemNum) - 1) * 2;
            classNameMap.set(idx.toString(), className);
            console.log(`Map: Class ${itemNum} (ctrl${idx}) → ${className}`);
          }
        }
      }
    }
  });

  console.log(`Built class map with ${classNameMap.size} entries`);

  // Find all table rows with 9 cells (section rows)
  const allSectionRows = Array.from(document.querySelectorAll('tr')).filter(row =>
    row.querySelectorAll('td').length === 9
  );

  console.log(`Found ${allSectionRows.length} total section rows`);

  // Group sections by class and type (enrolled vs plan)
  const enrolledMap = new Map();
  const planMap = new Map();

  allSectionRows.forEach(row => {
    const sectionData = extractSectionFromRow(row, classNameMap);
    if (!sectionData || !sectionData.className) return;

    const { className, section } = sectionData;

    // Check if this row is within an alternate panel
    const isInAlternatePanel = row.closest('div[id^="altPanel"]') !== null;

    // Check if this is enrolled (has icon-ok) or plan (no icon-ok)
    const isEnrolled = row.querySelector('.icon-ok') !== null;

    // Alternates are always Plan sections (they're just alternatives)
    // Regular sections can be either Enrolled or Plan
    if (isInAlternatePanel) {
      // Add to Plan (alternate options)
      if (!planMap.has(className)) {
        planMap.set(className, []);
      }
      planMap.get(className).push(section);
      console.log(`○ ALTERNATE: ${className} ${section.type} ${section.sectionNumber} [${section.status}]`);
    } else if (isEnrolled) {
      // Add to Study List (enrolled)
      if (!enrolledMap.has(className)) {
        enrolledMap.set(className, []);
      }
      enrolledMap.get(className).push(section);
      console.log(`✓ ENROLLED: ${className} ${section.type} ${section.sectionNumber}`);
    } else {
      // Add to Plan (available alternatives)
      if (!planMap.has(className)) {
        planMap.set(className, []);
      }
      planMap.get(className).push(section);
      console.log(`○ PLAN: ${className} ${section.type} ${section.sectionNumber} [${section.status}]`);
    }
  });

  // Convert maps to arrays
  enrolledMap.forEach((sections, className) => {
    enrolledClasses.push({ name: className, sections, type: 'enrolled' });
  });

  planMap.forEach((sections, className) => {
    planClasses.push({ name: className, sections, type: 'plan' });
  });

  console.log(`Study List: ${enrolledClasses.length} classes`);
  console.log(`Plan: ${planClasses.length} classes`);

  return { enrolledClasses, planClasses };
}

function extractSectionFromRow(row, classNameMap) {
  try {
    const cells = Array.from(row.querySelectorAll('td'));

    // Section rows have 9 cells - skip other rows
    if (cells.length !== 9) {
      return null;
    }

    // Extract data from cells
    const sectionText = cells[1]?.textContent.trim(); // "Lec 1", "Dis 1D"
    const statusText = cells[2]?.textContent.trim(); // "Enrolled", "Open", "Closed", "Waitlist"
    const daysText = cells[4]?.textContent.trim(); // "MW", "MWF", "R"
    const timeText = cells[5]?.textContent.trim(); // "11am-12:15pm"
    const locationText = cells[6]?.textContent.trim();
    const unitsText = cells[7]?.textContent.trim();

    // Get class name from map using row ID
    const rowId = row.id || '';

    // Try to extract class name using different patterns
    let className = null;

    // Pattern 1: Regular class rows (ctrl0_sectionListView, ctrl2_sectionListView, etc.)
    const ctrlMatch = rowId.match(/ctrl(\d+)_sectionListView/);
    if (ctrlMatch) {
      className = classNameMap.get(ctrlMatch[1]);
    }

    // Pattern 2: Alternate rows might have a different ID pattern
    // Try to find the class ID from the row ID by extracting the numeric portion
    if (!className) {
      // Extract numeric ID (e.g., "8817774" from the row)
      const numericMatch = rowId.match(/(\d+)/);
      if (numericMatch) {
        className = classNameMap.get(numericMatch[1]);
      }
    }

    // Pattern 3: Look up in parent elements for the class label
    if (!className) {
      const parentRow = row.closest('table')?.querySelector('p[id^="crsLabel"]');
      if (parentRow) {
        const labelId = parentRow.id.replace('crsLabel', '');
        className = classNameMap.get(labelId);
      }
    }

    if (!className) {
      console.log(`No class found for row: ${rowId}`);
      return null;
    }

    // Parse section number and type
    let sectionNumber = '';
    let type = 'LEC';

    const sectionMatch = sectionText.match(/(Lec|Dis|Lab)\s*(\d+[A-Z]?)/i);
    if (sectionMatch) {
      type = sectionMatch[1].toUpperCase().substring(0, 3);
      if (type === 'LEC') type = 'LEC';
      else if (type === 'DIS') type = 'DIS';
      else if (type === 'LAB') type = 'LAB';
      sectionNumber = sectionMatch[2];
    }

    // Parse days
    const days = parseDays(daysText);
    if (!days || days.length === 0) {
      console.log('No valid days found');
      return null;
    }

    // Parse time with new format
    const timeMatch = timeText.match(/(\d{1,2}(?::\d{2})?[ap]m)\s*-\s*(\d{1,2}(?::\d{2})?[ap]m)/i);
    if (!timeMatch) {
      console.log('No valid time found:', timeText);
      return null;
    }

    const startTime = normalizeTime(timeMatch[1]);
    const endTime = normalizeTime(timeMatch[2]);

    const section = {
      sectionNumber,
      type,
      schedule: {
        days,
        startTime,
        endTime,
        location: locationText
      },
      status: statusText
    };

    console.log(`✓ Extracted: ${className} ${type} ${sectionNumber}, ${days.join('')} ${startTime}-${endTime}`);

    return {
      className,
      section
    };
  } catch (e) {
    console.error('Error extracting enrolled section:', e);
    return null;
  }
}

function parseDays(daysText) {
  if (!daysText) return [];

  const days = [];
  const cleaned = daysText.toUpperCase().trim();

  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i];
    if (char === 'M') days.push('Mo');
    else if (char === 'T') {
      // Check if next char is 'R' for Thursday
      if (i + 1 < cleaned.length && cleaned[i + 1] === 'R') {
        days.push('Th');
        i++; // Skip the 'R'
      } else {
        days.push('Tu');
      }
    }
    else if (char === 'W') days.push('We');
    else if (char === 'R') {
      // Standalone R means Thursday
      if (i === 0 || cleaned[i - 1] !== 'T') {
        days.push('Th');
      }
    }
    else if (char === 'F') days.push('Fr');
  }

  return days;
}

function normalizeTime(timeStr) {
  // Convert "9am" to "9:00 AM" and "9:50pm" to "9:50 PM"
  const match = timeStr.match(/(\d{1,2})(?::(\d{2}))?([ap]m)/i);
  if (!match) return timeStr;

  const hours = match[1];
  const minutes = match[2] || '00';
  const period = match[3].toUpperCase();

  return `${hours}:${minutes} ${period}`;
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
  // This function is kept for backwards compatibility but not used anymore
  // Data is now extracted directly from cells in extractSectionFromEnrolledRow
  return null;
}

function extractSchedule(text) {
  // Deprecated - not used anymore
  return { days: [], startTime: '', endTime: '', location: '' };
}

function extractStatus(text) {
  // Deprecated - not used anymore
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
  // Filter to include enrolled or open sections
  return classes.map(cls => ({
    ...cls,
    sections: cls.sections.filter(sec => sec.status === 'Open' || sec.status === 'Enrolled')
  })).filter(cls => cls.sections.length > 0); // Remove classes with no valid sections
}

function displayResults(data) {
  let html = '';

  const { enrolledClasses, planClasses } = data;

  if (enrolledClasses.length === 0 && planClasses.length === 0) {
    html = '<div class="eh-status">❌ No classes found. Make sure you\'re on the Class Planner page.</div>';
  } else {
    // Show enrolled classes (Study List - FIXED)
    if (enrolledClasses.length > 0) {
      html += `<div class="eh-section" style="border-left-color: #10b981;">
        <div class="eh-section-title">✅ Enrolled (Study List) - ${enrolledClasses.length} classes</div>`;

      enrolledClasses.forEach(cls => {
        html += `<div style="margin-bottom: 8px;">
          <strong style="font-size: 11px;">${cls.name}</strong>`;

        cls.sections.forEach(sec => {
          const daysStr = sec.schedule.days.join(', ');
          html += `<div class="eh-class" style="padding-left: 12px; font-size: 10px;">
            ${sec.type} ${sec.sectionNumber}: ${daysStr} ${sec.schedule.startTime}-${sec.schedule.endTime}
            <span style="background: #10b981; color: white; padding: 2px 6px; border-radius: 3px; font-size: 9px; margin-left: 4px;">ENROLLED</span>
          </div>`;
        });

        html += '</div>';
      });

      html += '</div>';
    }

    // Show all plan classes (with all sections including alternates)
    if (planClasses.length > 0) {
      html += `<div class="eh-section" style="border-left-color: #3b82f6;">
        <div class="eh-section-title">📋 Plan Classes - ${planClasses.length} classes</div>
        <div style="font-size: 10px; color: #6b7280; margin-bottom: 8px;">
          All sections including alternates:
        </div>`;

      planClasses.forEach(cls => {
        const openSections = cls.sections.filter(sec => sec.status.includes('Open') || sec.status.includes('Left'));
        const totalSections = cls.sections.length;

        html += `<div style="margin-bottom: 12px; padding: 8px; background: white; border-radius: 4px; border: 1px solid #e5e7eb;">
          <strong style="font-size: 11px; color: #1f2937;">${cls.name}</strong>
          <span style="font-size: 9px; color: #6b7280; margin-left: 6px;">(${openSections.length} open of ${totalSections} sections)</span>
          <div style="margin-top: 4px;">`;

        cls.sections.forEach(sec => {
          const daysStr = sec.schedule.days.join(', ');

          // Parse status to get detailed information
          // For PLAN classes, "Enrolled" status means this section is enrolled in another class
          let statusDisplay = '';
          let statusColor = '';
          let statusBg = '';

          if (sec.status.includes('Waitlist')) {
            // Extract waitlist count (e.g., "Waitlist5 of 10")
            const waitlistMatch = sec.status.match(/Waitlist\s*(\d+)/);
            const count = waitlistMatch ? waitlistMatch[1] : '?';
            statusDisplay = `Waitlist (${count})`;
            statusColor = '#d97706';
            statusBg = '#fef3c7';
          } else if (sec.status.includes('Open') || sec.status.includes('Left')) {
            // Extract open spots (e.g., "Open38 of 160 Left")
            const openMatch = sec.status.match(/Open\s*(\d+)\s*of\s*(\d+)/);
            if (openMatch) {
              statusDisplay = `${openMatch[1]} left`;
              statusColor = '#10b981';
              statusBg = '#d1fae5';
            } else {
              statusDisplay = 'Open';
              statusColor = '#10b981';
              statusBg = '#d1fae5';
            }
          } else if (sec.status.includes('Closed') || sec.status.includes('Full')) {
            statusDisplay = 'Full';
            statusColor = '#ef4444';
            statusBg = '#fee2e2';
          } else if (sec.status.includes('Enrolled')) {
            // This section is enrolled (possibly in another class)
            // Show as unavailable for plan classes
            statusDisplay = 'Unavailable';
            statusColor = '#6b7280';
            statusBg = '#f3f4f6';
          } else {
            statusDisplay = sec.status;
            statusColor = '#6b7280';
            statusBg = '#f3f4f6';
          }

          html += `<div class="eh-class" style="padding: 4px 0 4px 12px; font-size: 10px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span>${sec.type} ${sec.sectionNumber}: ${daysStr} ${sec.schedule.startTime}-${sec.schedule.endTime}</span>
              <span style="background: ${statusBg}; color: ${statusColor}; padding: 2px 6px; border-radius: 3px; font-size: 9px; font-weight: 600;">
                ${statusDisplay}
              </span>
            </div>
          </div>`;
        });

        html += '</div></div>';
      });

      html += '</div>';
    }

    // Find valid combinations from Plan that don't conflict with enrolled OR each other
    const openPlanClasses = planClasses.map(cls => ({
      ...cls,
      sections: cls.sections.filter(sec => sec.status.includes('Open') || sec.status.includes('Left'))
    })).filter(cls => cls.sections.length > 0);

    if (openPlanClasses.length > 0) {
      const enrolledSections = enrolledClasses.flatMap(cls => cls.sections);
      const validCombos = findValidPlanCombinations(openPlanClasses, enrolledSections);

      if (validCombos.length === 0) {
        html += '<div class="eh-status" style="background: #fef3c7; color: #92400e;">⚠️ No conflict-free combinations found. All open Plan sections conflict with your enrolled classes or each other.</div>';
      } else {
        // Show valid enrollment combinations
        html += `<div class="eh-section" style="border-left-color: #8b5cf6;">
          <div class="eh-section-title">🎯 Valid Enrollment Options (${validCombos.length})</div>
          <div style="font-size: 10px; color: #6b7280; margin-bottom: 8px;">
            These open sections don't conflict with your enrolled classes:
          </div>`;

        // Limit display to first 5 combinations
        const displayLimit = Math.min(validCombos.length, 5);

        for (let i = 0; i < displayLimit; i++) {
          const combo = validCombos[i];
          html += `<div style="margin-bottom: 10px; padding: 8px; background: white; border-radius: 4px; border: 1px solid #e5e7eb;">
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

function findValidPlanCombinations(planClasses, enrolledSections) {
  // Find combinations of Plan sections that:
  // 1. Don't conflict with enrolled sections
  // 2. Don't conflict with each other

  const validCombinations = [];

  function generateCombinations(classIndex, currentCombination) {
    if (classIndex === planClasses.length) {
      // Check if this combination is valid
      const planSections = currentCombination.map(item => item.section);

      // Check conflicts with enrolled sections
      for (const planSec of planSections) {
        for (const enrolledSec of enrolledSections) {
          if (hasTimeConflict(planSec, enrolledSec)) {
            return; // Invalid - conflicts with enrolled
          }
        }
      }

      // Check conflicts within plan sections
      for (let i = 0; i < planSections.length; i++) {
        for (let j = i + 1; j < planSections.length; j++) {
          if (hasTimeConflict(planSections[i], planSections[j])) {
            return; // Invalid - plan sections conflict with each other
          }
        }
      }

      // Valid combination!
      validCombinations.push([...currentCombination]);
      return;
    }

    const currentClass = planClasses[classIndex];

    // Try each section of the current plan class
    currentClass.sections.forEach(section => {
      currentCombination.push({
        className: currentClass.name,
        section: section
      });

      generateCombinations(classIndex + 1, currentCombination);

      currentCombination.pop();
    });
  }

  generateCombinations(0, []);
  return validCombinations;
}

function updateContent(html) {
  const content = document.getElementById('eh-content');
  if (content) content.innerHTML = html;
}
