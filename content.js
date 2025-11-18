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
    alternatesExpanded = false; // Reset when stopping
    btn.textContent = 'Start Monitor';
    btn.classList.remove('eh-btn-stop');
    updateContent('<div class="eh-status">Monitoring stopped</div>');
  } else {
    monitoring = true;
    alternatesExpanded = false; // Reset when starting
    btn.textContent = 'Stop Monitor';
    btn.classList.add('eh-btn-stop');
    runAnalysis();
    monitorInterval = setInterval(runAnalysis, REFRESH_RATE);
  }
}

function runAnalysis() {
  console.log('=== RUNNING ANALYSIS ===');

  // Only expand alternates once on first run
  if (!alternatesExpanded) {
    expandAlternates(() => {
      alternatesExpanded = true;
      const classes = extractClasses();
      console.log('Extracted classes:', classes);
      displayResults(classes);
    });
  } else {
    // Alternates already expanded, just analyze
    const classes = extractClasses();
    console.log('Extracted classes:', classes);
    displayResults(classes);
  }
}

function expandAlternates(callback) {
  // Find all alternate toggle buttons
  const toggleButtons = document.querySelectorAll('button[id^="altTog"]');
  console.log(`Found ${toggleButtons.length} alternate toggle buttons`);

  if (toggleButtons.length === 0) {
    // No alternates to expand, proceed directly
    callback();
    return;
  }

  // Check which buttons need to be expanded
  const buttonsToExpand = [];
  toggleButtons.forEach(btn => {
    const isExpanded = btn.getAttribute('aria-expanded') === 'true';
    if (!isExpanded) {
      buttonsToExpand.push(btn);
    }
  });

  // If all are already expanded, proceed immediately
  if (buttonsToExpand.length === 0) {
    callback();
    return;
  }

  // Expand the buttons that aren't expanded yet
  buttonsToExpand.forEach((btn, index) => {
    console.log(`Expanding alternates: ${btn.id}`);
    btn.click();
  });

  // Wait for content to load after expanding, then callback
  setTimeout(callback, 500); // Wait 500ms for content to load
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
    'Arts': 'ARTS',
    'Art': 'ART',
    'English': 'ENGL',
    'History': 'HIST',
    'Physics': 'PHYSICS',
    'Chemistry': 'CHEM',
    'Biology': 'LIFESCI',
    'Life Sciences': 'LIFESCI',
    'Political Science': 'POL SCI',
    'Psychology': 'PSYCH'
    // Add more as needed
  };

  // Try exact match first
  if (subjectMap[subjectName]) {
    return subjectMap[subjectName];
  }

  // Try partial match (in case of extra text)
  for (const [key, value] of Object.entries(subjectMap)) {
    if (subjectName.includes(key)) {
      return value;
    }
  }

  // Fallback: return first word or abbreviation
  const firstWord = subjectName.split(' ')[0];
  return firstWord.toUpperCase().substring(0, 7); // Max 7 chars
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
  // Find all paragraphs with "Class X:" pattern
  const allParagraphs = document.querySelectorAll('p[id^="crsLabel"]');
  console.log(`Found ${allParagraphs.length} class label paragraphs`);

  let lastClassName = null; // Track the most recent class name for alternates

  allParagraphs.forEach((p, index) => {
    const text = p.textContent;

    // Check for main class labels: "Class X: Subject"
    const classMatch = text.match(/Class\s+(\d+):\s+(.+)/);
    if (classMatch) {
      const classNum = classMatch[1]; // "1", "2", etc
      const subject = classMatch[2]; // "Statistics", "Mathematics", etc

      // Get the next sibling paragraph which should have the course number
      const nextP = p.nextElementSibling;
      if (nextP && nextP.tagName === 'P') {
        const courseText = nextP.textContent;
        // Pattern: "20 - Introduction to..."
        const courseMatch = courseText.match(/^(\d{1,3}[A-Z]?)\s*[-–—]/);

        if (courseMatch) {
          const courseNumber = courseMatch[1];
          // Create class code: subject abbreviation + number
          const subjectCode = getSubjectCode(subject);
          const className = `${subjectCode} ${courseNumber}`;

          // Map using indices 0, 2, 4, 6... (they skip even numbers)
          const idx = (parseInt(classNum) - 1) * 2;
          classNameMap.set(idx.toString(), className);
          console.log(`Map: Class ${classNum} (ctrl${idx}) → ${className}`);

          // Store this as the last class name for subsequent alternates
          lastClassName = className;
        }
      }
    }

    // Check for alternate labels: "Alternate X:"
    const altMatch = text.match(/Alternate\s+(\d+):/);
    if (altMatch && lastClassName) {
      const altNum = altMatch[1];

      // Get the next sibling paragraph which might have more info
      const nextP = p.nextElementSibling;
      if (nextP && nextP.tagName === 'P') {
        const courseText = nextP.textContent;
        // Check if this alternate is for a different course
        const courseMatch = courseText.match(/^(\d{1,3}[A-Z]?)\s*[-–—]/);

        if (courseMatch) {
          const courseNumber = courseMatch[1];
          // Try to extract subject from the alternate's paragraph
          const subjectMatch = courseText.match(/^(\d{1,3}[A-Z]?)\s*[-–—]\s*(.+)/);
          if (subjectMatch) {
            // This alternate might be for a different class
            // For now, we'll use the lastClassName as the base
          }
        }
      }

      // Find the row ID for this alternate
      // Alternates are typically in divs with IDs like "altPanel-XXXXXXX"
      const altPanel = p.closest('[id^="altPanel"]');
      if (altPanel) {
        const altPanelId = altPanel.id;
        // Map the alt panel number to the class name
        classNameMap.set(altPanelId, lastClassName);
      }

      // Also try to find by looking for row IDs in the alternate section
      const parentDiv = p.closest('div');
      if (parentDiv) {
        const rows = parentDiv.querySelectorAll('tr[id]');
        rows.forEach(row => {
          const rowId = row.id;
          // Extract the numeric ID from row IDs
          const numMatch = rowId.match(/(\d+)/);
          if (numMatch) {
            classNameMap.set(numMatch[1], lastClassName);
          }
        });
      }

      console.log(`Map: Alternate ${altNum} → ${lastClassName}`);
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

    // Check if this is enrolled (has icon-ok) or plan (no icon-ok)
    const isEnrolled = row.querySelector('.icon-ok') !== null;

    if (isEnrolled) {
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
    const statusCell = cells[2]; // Status cell - may contain multiple elements
    const daysText = cells[4]?.textContent.trim(); // "MW", "MWF", "R"
    const timeText = cells[5]?.textContent.trim(); // "11am-12:15pm"
    const locationText = cells[6]?.textContent.trim();
    const unitsText = cells[7]?.textContent.trim();

    // Parse status - look for seat availability info, not just "Enrolled"
    const statusText = parseStatusFromCell(statusCell);

    // Get class name from map using row ID
    const rowId = row.id || '';
    let className = null;

    // Try multiple patterns to find the class name
    // Pattern 1: ctrl0_sectionListView, ctrl2_sectionListView (main classes)
    const mainMatch = rowId.match(/ctrl(\d+)_sectionListView/);
    if (mainMatch) {
      className = classNameMap.get(mainMatch[1]);
    }

    // Pattern 2: Try finding by numeric ID in the row ID (for alternates)
    if (!className) {
      const numericMatches = rowId.match(/\d+/g);
      if (numericMatches) {
        // Try each numeric part
        for (const num of numericMatches) {
          className = classNameMap.get(num);
          if (className) break;
        }
      }
    }

    // Pattern 3: Look up the DOM tree to find the nearest class label
    if (!className) {
      let parent = row.parentElement;
      let depth = 0;
      while (parent && depth < 10) {
        // Look for a preceding paragraph with class info
        const prevP = parent.querySelector('p[id^="crsLabel"]');
        if (prevP) {
          const text = prevP.textContent;
          // Try to extract from "Class X:" or "Alternate X:"
          const classMatch = text.match(/(?:Class|Alternate)\s+\d+:\s*(.+)/);
          if (classMatch) {
            // Try to find this in our map by matching the text
            for (const [key, value] of classNameMap.entries()) {
              if (value && text.includes(value.replace(' ', ''))) {
                className = value;
                break;
              }
            }
            if (className) break;
          }
        }
        parent = parent.parentElement;
        depth++;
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

function parseStatusFromCell(statusCell) {
  if (!statusCell) return 'Unknown';

  // Get the full text content
  const fullText = statusCell.textContent.trim();

  // Look for seat availability patterns first (these are most important)
  // Pattern: "Open38 of 160 Left" or "Open 38 of 160 Left"
  const openMatch = fullText.match(/Open\s*(\d+)\s*of\s*(\d+)\s*Left/i);
  if (openMatch) {
    return `Open${openMatch[1]} of ${openMatch[2]} Left`;
  }

  // Pattern: "ClosedClass Full (40)" or "Closed Class Full (40)"
  const closedMatch = fullText.match(/Closed\s*Class\s*Full\s*\((\d+)\)/i);
  if (closedMatch) {
    return `ClosedClass Full (${closedMatch[1]})`;
  }

  // Pattern: "Waitlist" with possible numbers
  const waitlistMatch = fullText.match(/Waitlist/i);
  if (waitlistMatch) {
    return 'Waitlist';
  }

  // If we just see "Enrolled" and nothing else useful, check for any numbers
  // that might indicate seat availability
  if (fullText.includes('Enrolled')) {
    // Look for a number pattern that might be hidden in the cell
    const numbersMatch = fullText.match(/(\d+)\s*of\s*(\d+)/);
    if (numbersMatch) {
      return `Open${numbersMatch[1]} of ${numbersMatch[2]} Left`;
    }
    // If no additional info, keep "Enrolled"
    return 'Enrolled';
  }

  // Fallback: return the original text
  return fullText || 'Unknown';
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

    // Show plan classes with open sections
    if (planClasses.length > 0) {
      const openPlanClasses = planClasses.map(cls => ({
        ...cls,
        sections: cls.sections.filter(sec => sec.status === 'Open')
      })).filter(cls => cls.sections.length > 0);

      if (openPlanClasses.length > 0) {
        html += `<div class="eh-section" style="border-left-color: #3b82f6;">
          <div class="eh-section-title">📋 Plan (Open Sections) - ${openPlanClasses.length} classes</div>`;

        openPlanClasses.forEach(cls => {
          html += `<div style="margin-bottom: 8px;">
            <strong style="font-size: 11px;">${cls.name}</strong>`;

          cls.sections.forEach(sec => {
            const daysStr = sec.schedule.days.join(', ');
            html += `<div class="eh-class" style="padding-left: 12px; font-size: 10px;">
              ${sec.type} ${sec.sectionNumber}: ${daysStr} ${sec.schedule.startTime}-${sec.schedule.endTime}
              <span style="background: #3b82f6; color: white; padding: 2px 6px; border-radius: 3px; font-size: 9px; margin-left: 4px;">OPEN</span>
            </div>`;
          });

          html += '</div>';
        });

        html += '</div>';

        // Find valid combinations from Plan that don't conflict with enrolled OR each other
        const enrolledSections = enrolledClasses.flatMap(cls => cls.sections);
        const validCombos = findValidPlanCombinations(openPlanClasses, enrolledSections);

        if (validCombos.length === 0) {
          html += '<div class="eh-status" style="background: #fef3c7; color: #92400e;">⚠️ No conflict-free Plan combinations found. All Plan sections conflict with your enrolled classes or each other.</div>';
        } else {
          // Show valid enrollment combinations
          html += `<div class="eh-section" style="border-left-color: #8b5cf6;">
            <div class="eh-section-title">🎯 Valid Plan Enrollment Options (${validCombos.length})</div>
            <div style="font-size: 10px; color: #6b7280; margin-bottom: 8px;">
              These Plan sections don't conflict with your enrolled classes or each other:
            </div>`;

          // Limit display to first 10 combinations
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
