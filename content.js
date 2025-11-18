console.log('UCLA Enrollment Helper: Loaded');

const REFRESH_RATE = 1000;
let monitoring = false;
let monitorInterval = null;
let alternatesExpanded = false; // Track if we've already expanded alternates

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
    // Reset alternates flag in case user wants to restart
    alternatesExpanded = false;
  } else {
    monitoring = true;
    btn.textContent = 'Stop Monitor';
    btn.classList.add('eh-btn-stop');
    runAnalysis();
    monitorInterval = setInterval(runAnalysis, REFRESH_RATE);
  }
}

async function expandAllAlternates() {
  // Only expand once, then stop checking
  if (alternatesExpanded) {
    console.log('Alternates already expanded, skipping...');
    return;
  }

  console.log('=== EXPANDING ALTERNATES ===');

  // Find all alternate toggle buttons (id starts with "altTog")
  const altButtons = Array.from(document.querySelectorAll('button[id^="altTog"]'));
  console.log(`Found ${altButtons.length} alternate toggle buttons`);

  let expandedCount = 0;

  for (const btn of altButtons) {
    // Check if button is showing "+" icon (collapsed)
    const plusIcon = btn.querySelector('.icon-plus');
    if (plusIcon) {
      console.log(`Expanding alternates: ${btn.id}`);
      btn.click();
      expandedCount++;
      // Wait a bit for the alternates to expand
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  console.log(`Expanded ${expandedCount} alternate sections`);

  // Verify all are now expanded and set flag
  setTimeout(() => {
    const stillCollapsed = document.querySelectorAll('button[id^="altTog"] .icon-plus');
    if (stillCollapsed.length === 0) {
      console.log('✓ All alternates verified as expanded');
      alternatesExpanded = true; // Set flag to stop checking
    } else {
      console.log(`⚠ Still ${stillCollapsed.length} collapsed alternates remaining`);
      // Set flag anyway after one attempt
      alternatesExpanded = true;
    }
  }, 500);
}

async function runAnalysis() {
  console.log('=== RUNNING ANALYSIS ===');

  // First, expand all alternates (only once)
  await expandAllAlternates();

  // Extract classes (will work better with expanded alternates)
  const classes = extractClasses();
  console.log('Extracted classes:', classes);
  displayResults(classes);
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

  return subjectMap[subjectName] || subjectName.substring(0, 1).toUpperCase();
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

    // Check if this is enrolled (has icon-ok) AND NOT in an alternate panel
    const hasEnrollIcon = row.querySelector('.icon-ok') !== null;
    const isEnrolled = hasEnrollIcon && !isInAlternatePanel;

    if (isEnrolled) {
      // Add to Study List (enrolled) - these are current enrollments
      // Create a unique key to avoid duplicates
      const sectionKey = `${section.type}-${section.sectionNumber}`;

      if (!enrolledMap.has(className)) {
        enrolledMap.set(className, new Map());
      }

      const classEnrolled = enrolledMap.get(className);
      if (!classEnrolled.has(sectionKey)) {
        classEnrolled.set(sectionKey, section);
        console.log(`✓ ENROLLED: ${className} ${section.type} ${section.sectionNumber}`);
      }

      // ALSO add to Plan (so we can consider swapping them for alternates)
      if (!planMap.has(className)) {
        planMap.set(className, []);
      }
      planMap.get(className).push(section);
    } else if (isInAlternatePanel) {
      // Find the parent class this alternate belongs to
      // Try multiple approaches to find the parent container
      let parentContainer = row.closest('div[id^="ctl00_MainContent_planClassListView_courseListView_ctrl"]');

      // If that didn't work, try finding any parent with courseListView in ID
      if (!parentContainer) {
        parentContainer = row.closest('div[id*="courseListView_ctrl"]');
      }

      let parentClassName = null;

      if (parentContainer) {
        console.log(`🔍 Found parent container with ID: ${parentContainer.id}`);
        // Extract the ctrl number that comes RIGHT AFTER courseListView_
        const parentMatch = parentContainer.id.match(/courseListView_ctrl(\d+)/);
        if (parentMatch) {
          parentClassName = classNameMap.get(parentMatch[1]);
          console.log(`🔍 Parent ctrl${parentMatch[1]} maps to: ${parentClassName}`);
        } else {
          console.log(`⚠️ Could not extract ctrl number from: ${parentContainer.id}`);
        }
      } else {
        console.log(`⚠️ No parent container found for alternate row`);
        // Fallback: Check if this className exists as a main class in the classNameMap
        // Main classes have ctrl numbers, so look for entries with ctrl in the key
        const mainClasses = new Set();
        classNameMap.forEach((name, key) => {
          if (key.startsWith('ctrl') || (!isNaN(parseInt(key)) && parseInt(key) < 100)) {
            mainClasses.add(name);
          }
        });

        if (mainClasses.has(className)) {
          parentClassName = className;
          console.log(`✓ Fallback: ${className} found in main classes`);
        }
      }

      // Only add if it's the same class as the parent (skip different course alternates like A 10 for ECON 1)
      if (parentClassName && className === parentClassName) {
        if (!planMap.has(className)) {
          planMap.set(className, []);
        }
        planMap.get(className).push(section);
        console.log(`○ ALTERNATE: ${className} ${section.type} ${section.sectionNumber} [${section.status}]`);
      } else {
        console.log(`⊗ SKIPPED ALTERNATE (different class): ${className} (extracted) is not same as ${parentClassName} (parent) - SKIPPING`);
      }
    } else {
      // Add to Plan (available alternatives)
      if (!planMap.has(className)) {
        planMap.set(className, []);
      }
      planMap.get(className).push(section);
      console.log(`○ PLAN: ${className} ${section.type} ${section.sectionNumber} [${section.status}]`);
    }
  });

  // Convert maps to arrays (for enrolled, convert Map of Maps to array)
  enrolledMap.forEach((sectionsMap, className) => {
    const sections = Array.from(sectionsMap.values());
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
    const isInAlternatePanel = row.closest('div[id^="altPanel"]') !== null;

    // Try to extract class name using different patterns
    let className = null;
    let matchPattern = '';

    // For alternates, ALWAYS use the closest class label (could be different class)
    if (isInAlternatePanel) {
      // Walk up the DOM tree to find the nearest class label for THIS alternate
      let currentElement = row.parentElement;
      let foundLabel = null;

      while (currentElement && !foundLabel) {
        // Look backwards for a <p id="crsLabel"> before this row
        const prevElements = Array.from(currentElement.querySelectorAll('p[id^="crsLabel"]'));

        for (let i = prevElements.length - 1; i >= 0; i--) {
          const labelElement = prevElements[i];
          // Check if this label appears before our row in the DOM
          if (labelElement.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) {
            foundLabel = labelElement;
            break;
          }
        }

        if (foundLabel) {
          const labelId = foundLabel.id.replace('crsLabel', '');
          className = classNameMap.get(labelId);
          matchPattern = `Alternate label (${labelId})`;
          console.log(`[ROW DEBUG] Alternate label match: ${labelId} → ${className}`);
          break;
        }

        currentElement = currentElement.parentElement;
      }
    }

    // Pattern 1: Extract the FIRST ctrl number after courseListView_ (for main plan rows)
    if (!className) {
      const ctrlMatch = rowId.match(/courseListView_ctrl(\d+)/);
      if (ctrlMatch) {
        className = classNameMap.get(ctrlMatch[1]);
        matchPattern = `Pattern 1 (ctrl${ctrlMatch[1]})`;
        console.log(`[ROW DEBUG] Pattern 1 match: ctrl${ctrlMatch[1]} → ${className}`);
      }
    }

    // Pattern 2: Alternate rows might have a different ID pattern
    // Try to find the class ID from the row ID by extracting the numeric portion
    if (!className) {
      // Extract numeric ID (e.g., "8817774" from the row)
      const numericMatch = rowId.match(/(\d+)/);
      if (numericMatch) {
        className = classNameMap.get(numericMatch[1]);
        matchPattern = `Pattern 2 (${numericMatch[1]})`;
        console.log(`[ROW DEBUG] Pattern 2 match: ${numericMatch[1]} → ${className}`);
      }
    }

    // Pattern 3: Look up in parent elements for the class label
    // FIXED: Find the class label that contains this row, not just the first one in the table
    if (!className) {
      // Walk up the DOM tree to find the nearest class label
      let currentElement = row.parentElement;
      let foundLabel = null;

      while (currentElement && !foundLabel) {
        // Look backwards for a <p id="crsLabel"> before this row
        const prevElements = Array.from(currentElement.querySelectorAll('p[id^="crsLabel"]'));

        for (let i = prevElements.length - 1; i >= 0; i--) {
          const labelElement = prevElements[i];
          // Check if this label appears before our row in the DOM
          if (labelElement.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) {
            foundLabel = labelElement;
            break;
          }
        }

        if (!foundLabel && currentElement.id && currentElement.id.includes('ctrl')) {
          // Try to extract ctrl number from parent container
          const containerMatch = currentElement.id.match(/ctrl(\d+)/);
          if (containerMatch) {
            className = classNameMap.get(containerMatch[1]);
            matchPattern = `Pattern 3 (container ctrl${containerMatch[1]})`;
            console.log(`[ROW DEBUG] Pattern 3 container match: ctrl${containerMatch[1]} → ${className}`);
            break;
          }
        }

        currentElement = currentElement.parentElement;
      }

      if (foundLabel && !className) {
        const labelId = foundLabel.id.replace('crsLabel', '');
        className = classNameMap.get(labelId);
        matchPattern = `Pattern 3 (label ${labelId})`;
        console.log(`[ROW DEBUG] Pattern 3 label match: ${labelId} → ${className}`);
      }
    }

    if (!className) {
      console.log(`[ROW DEBUG] ❌ No class found for row: ${rowId}`);
      return null;
    }

    console.log(`[ROW DEBUG] ✓ Matched ${className} using ${matchPattern}`);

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
  const MAX_COMBINATIONS = 100; // Limit to prevent infinite loops
  const validCombinations = [];

  // Generate all possible section combinations
  function generateCombinations(classIndex, currentCombination) {
    // Early exit if we've found enough combinations
    if (validCombinations.length >= MAX_COMBINATIONS) {
      return;
    }

    if (classIndex === classes.length) {
      // Check if this combination has no conflicts
      if (!hasAnyCombinationConflict(currentCombination)) {
        validCombinations.push([...currentCombination]);
      }
      return;
    }

    const currentClass = classes[classIndex];

    // Try each section of the current class
    for (const section of currentClass.sections) {
      // Early exit if we've found enough combinations
      if (validCombinations.length >= MAX_COMBINATIONS) {
        break;
      }

      currentCombination.push({
        className: currentClass.name,
        section: section
      });

      generateCombinations(classIndex + 1, currentCombination);

      currentCombination.pop();
    }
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

    // Show plan classes (including all alternates regardless of status)
    if (planClasses.length > 0) {
      html += `<div class="eh-section" style="border-left-color: #3b82f6;">
        <div class="eh-section-title">📋 Plan (All Sections) - ${planClasses.length} classes</div>`;

      planClasses.forEach(cls => {
          html += `<div style="margin-bottom: 8px;">
            <strong style="font-size: 11px;">${cls.name}</strong>`;

          cls.sections.forEach(sec => {
            const daysStr = sec.schedule.days.join(', ');
            // Extract seat count from status like "Open42 of 160 Left"
            const seatInfo = sec.status.match(/(\d+)\s+of\s+(\d+)\s+Left/);
            const seatCount = seatInfo ? ` (${seatInfo[1]}/${seatInfo[2]})` : '';

            // Determine status color and label
            let statusColor = '#6b7280';
            let statusLabel = sec.status || 'Unknown';
            if (sec.status && sec.status.startsWith('Open')) {
              statusColor = '#10b981';
              statusLabel = `OPEN${seatCount}`;
            } else if (sec.status && sec.status.includes('Closed')) {
              statusColor = '#ef4444';
              statusLabel = 'CLOSED';
            } else if (sec.status && sec.status.includes('Waitlist')) {
              statusColor = '#f59e0b';
              statusLabel = 'WAITLIST';
            }

            html += `<div class="eh-class" style="padding-left: 12px; font-size: 10px;">
              ${sec.type} ${sec.sectionNumber}: ${daysStr} ${sec.schedule.startTime}-${sec.schedule.endTime}
              <span style="background: ${statusColor}; color: white; padding: 2px 6px; border-radius: 3px; font-size: 9px; margin-left: 4px;">${statusLabel}</span>
            </div>`;
          });

          html += '</div>';
        });

        html += '</div>';

        // Find valid combinations from Plan that don't conflict with EACH OTHER
        // Don't filter against enrolled - we want to see ALL possible plans including swaps
        const validCombos = findValidPlanCombinations(planClasses);

        console.log(`Found ${validCombos.length} valid non-conflicting combinations`);

        if (validCombos.length === 0) {
          html += '<div class="eh-status" style="background: #fef3c7; color: #92400e;">⚠️ No conflict-free Plan combinations found. All Plan sections conflict with your enrolled classes or each other.</div>';
        } else {
          // Sort combinations by:
          // 1. Number of Alt 1s (fewer is better - prefer original plan)
          // 2. Total available seats (higher is better)
          const rankedCombos = validCombos.map(comboData => {
            let totalSeats = 0;
            let numSwaps = 0; // Count how many alternates are NOT Alt 1

            comboData.alternateLabels.forEach(alt => {
              // Alt 1 = original plan, Alt 2+ = swaps
              if (alt.altNumber > 1) {
                numSwaps++;
              }
            });

            // Calculate total available seats
            comboData.sections.forEach(item => {
              const seatInfo = item.section.status.match(/(\d+)\s+of\s+(\d+)\s+Left/);
              if (seatInfo) {
                totalSeats += parseInt(seatInfo[1]);
              }
            });

            return { ...comboData, totalSeats, numSwaps };
          }).sort((a, b) => {
            // First sort by number of swaps (fewer is better = prefer original plan)
            if (a.numSwaps !== b.numSwaps) return a.numSwaps - b.numSwaps;
            // Then by total seats (descending)
            return b.totalSeats - a.totalSeats;
          });

          // Show valid enrollment combinations
          html += `<div class="eh-section" style="border-left-color: #8b5cf6;">
            <div class="eh-section-title">🎯 Recommended Enrollment Plans (${validCombos.length})</div>
            <div style="font-size: 10px; color: #6b7280; margin-bottom: 8px;">
              Distinct alternative combinations ranked by availability:
            </div>`;

          // Limit display to first 20 combinations to show more alternatives
          const displayLimit = Math.min(rankedCombos.length, 20);

          for (let i = 0; i < displayLimit; i++) {
            const { sections, alternateLabels, totalSeats, numSwaps } = rankedCombos[i];

            // Build plan title with alternatives (simplified)
            const planTitle = alternateLabels.map(alt =>
              alt.altNumber === 1 ? alt.className : `${alt.className} Alt ${alt.altNumber}`
            ).join(' + ');

            // Determine if this is the original plan (no swaps)
            const isOriginal = numSwaps === 0;
            const planLabel = isOriginal ? ' 🌟 ORIGINAL' : '';

            html += `<div style="margin-bottom: 10px; padding: 8px; background: white; border-radius: 4px; border: 1px solid ${isOriginal ? '#10b981' : '#e5e7eb'};">
              <div style="font-weight: 600; font-size: 11px; color: #8b5cf6; margin-bottom: 6px;">Plan ${String.fromCharCode(65 + i)}${planLabel}: ${planTitle}</div>`;

            // Group sections by class and display LEC + DIS on same line
            const sectionsByClass = {};
            sections.forEach(item => {
              if (!sectionsByClass[item.className]) {
                sectionsByClass[item.className] = [];
              }
              sectionsByClass[item.className].push(item.section);
            });

            Object.entries(sectionsByClass).forEach(([className, classSections]) => {
              const lec = classSections.find(s => s.type === 'LEC');
              const dis = classSections.find(s => s.type === 'DIS');
              const lab = classSections.find(s => s.type === 'LAB');

              let lineText = `${className}: `;
              const parts = [];

              if (lec) {
                const lecDays = lec.schedule.days.join('');
                parts.push(`LEC ${lec.sectionNumber} (${lecDays} ${lec.schedule.startTime}-${lec.schedule.endTime})`);
              }
              if (dis) {
                const disDays = dis.schedule.days.join('');
                parts.push(`DIS ${dis.sectionNumber} (${disDays} ${dis.schedule.startTime}-${dis.schedule.endTime})`);
              }
              if (lab) {
                const labDays = lab.schedule.days.join('');
                parts.push(`LAB ${lab.sectionNumber} (${labDays} ${lab.schedule.startTime}-${lab.schedule.endTime})`);
              }

              lineText += parts.join(' + ');

              html += `<div style="font-size: 10px; color: #374151; padding: 2px 0; padding-left: 8px;">
                ${lineText}
              </div>`;
            });

            html += '</div>';
          }

          if (rankedCombos.length > displayLimit) {
            html += `<div style="font-size: 10px; color: #6b7280; text-align: center; margin-top: 8px;">
              + ${rankedCombos.length - displayLimit} more plans available
            </div>`;
          }

          html += '</div>';
        }
    }

    html += '<div class="eh-status" style="background: #dbeafe; color: #1e40af;">🔄 Auto-refreshing...</div>';
  }

  updateContent(html);
}

function findValidPlanCombinations(planClasses) {
  // Find combinations of Plan sections that:
  // 1. Don't conflict with each other
  // 2. Include all required section types (LEC + DIS) for each class
  // 3. Generate ALL possible plans (don't filter against enrolled)

  const MAX_COMBINATIONS = 200; // Increased to show more comprehensive plans
  const validCombinations = [];

  // First, for each class, find all valid complete schedules (LEC + DIS combinations)
  const classSchedules = planClasses.map(cls => {
    const schedules = [];

    // Group sections by type
    const sectionsByType = {};
    cls.sections.forEach(sec => {
      if (!sectionsByType[sec.type]) {
        sectionsByType[sec.type] = [];
      }
      sectionsByType[sec.type].push(sec);
    });

    // If class has only one section type (like LAB), just use those
    if (Object.keys(sectionsByType).length === 1) {
      const type = Object.keys(sectionsByType)[0];
      sectionsByType[type].forEach((sec, index) => {
        schedules.push({
          altNumber: index + 1,
          sections: [{ className: cls.name, section: sec }]
        });
      });
    } else {
      // Create all combinations of LEC + DIS (or other combinations)
      const lectures = sectionsByType['LEC'] || [];
      const discussions = sectionsByType['DIS'] || [];
      const labs = sectionsByType['LAB'] || [];

      let altNumber = 1;

      // Generate LEC + DIS combinations (without filtering against enrolled)
      lectures.forEach(lec => {
        discussions.forEach(dis => {
          // Check if LEC and DIS don't conflict with each other
          if (!hasTimeConflict(lec, dis)) {
            const schedule = [
              { className: cls.name, section: lec },
              { className: cls.name, section: dis }
            ];

            schedules.push({
              altNumber: altNumber++,
              sections: schedule
            });
          }
        });
      });

      // If we have labs too, add them to combinations
      if (labs.length > 0) {
        const existingSchedules = [...schedules];
        schedules.length = 0;
        altNumber = 1;

        existingSchedules.forEach(baseSchedule => {
          labs.forEach(lab => {
            // Check if lab doesn't conflict with existing schedule
            let hasConflict = false;
            for (const item of baseSchedule.sections) {
              if (hasTimeConflict(item.section, lab)) {
                hasConflict = true;
                break;
              }
            }

            if (!hasConflict) {
              schedules.push({
                altNumber: altNumber++,
                sections: [...baseSchedule.sections, { className: cls.name, section: lab }]
              });
            }
          });
        });
      }
    }

    console.log(`${cls.name}: Found ${schedules.length} valid complete schedules`);
    return { className: cls.name, schedules };
  });

  // Now combine schedules across classes
  function generateCombinations(classIndex, currentCombination, alternateLabels) {
    if (validCombinations.length >= MAX_COMBINATIONS) {
      return;
    }

    if (classIndex === classSchedules.length) {
      // Check if this combination is valid (no conflicts between classes)
      const allSections = currentCombination.flatMap(schedule => schedule.sections);

      let hasConflict = false;
      let conflictDetail = '';
      for (let i = 0; i < allSections.length; i++) {
        for (let j = i + 1; j < allSections.length; j++) {
          if (allSections[i].className !== allSections[j].className) {
            if (hasTimeConflict(allSections[i].section, allSections[j].section)) {
              hasConflict = true;
              conflictDetail = `${allSections[i].className} ${allSections[i].section.type} ${allSections[i].section.sectionNumber} conflicts with ${allSections[j].className} ${allSections[j].section.type} ${allSections[j].section.sectionNumber}`;
              break;
            }
          }
        }
        if (hasConflict) break;
      }

      if (!hasConflict) {
        validCombinations.push({
          sections: allSections,
          alternateLabels: [...alternateLabels]
        });
        if (validCombinations.length <= 3) {
          console.log(`✅ Valid combination ${validCombinations.length}:`, alternateLabels.map(a => `${a.className} Alt${a.altNumber}`).join(', '));
        }
      } else if (validCombinations.length === 0) {
        // Log first few conflicts to help debug
        console.log(`❌ Conflict: ${conflictDetail}`);
      }
      return;
    }

    const currentClassSchedules = classSchedules[classIndex];

    // Try each valid schedule for this class
    for (const schedule of currentClassSchedules.schedules) {
      if (validCombinations.length >= MAX_COMBINATIONS) {
        break;
      }

      currentCombination.push(schedule);
      alternateLabels.push({
        className: currentClassSchedules.className,
        altNumber: schedule.altNumber
      });

      generateCombinations(classIndex + 1, currentCombination, alternateLabels);

      currentCombination.pop();
      alternateLabels.pop();
    }
  }

  generateCombinations(0, [], []);
  console.log(`Total valid plans found: ${validCombinations.length}`);
  return validCombinations;
}

function updateContent(html) {
  const content = document.getElementById('eh-content');
  if (content) content.innerHTML = html;
}
