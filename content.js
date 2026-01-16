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
      <div class="eh-title">💡 Enrollment Helper</div>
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
      display: flex;
      flex-direction: column;
    }
    
    .eh-header {
      background: linear-gradient(135deg, #2563eb 0%, #7c3aed 100%);
      padding: 16px;
      color: white;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-radius: 12px 12px 0 0;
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
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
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
    // DON'T reset alternatesExpanded - keep dropdowns open across stop/start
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

  // Expand all Plan sections first so we can see them
  await expandAllAlternates();

  const classes = extractClasses();
  console.log('Extracted classes:', classes);
  displayResults(classes);
}

async function expandAllAlternates() {
  // Only expand once, then stop checking
  if (alternatesExpanded) {
    console.log('Alternates already expanded, skipping...');
    return;
  }

  // Set flag IMMEDIATELY to prevent overlapping calls
  alternatesExpanded = true;

  console.log('=== EXPANDING ALTERNATES ===');

  // Find ALL elements that could be alternate toggles
  const allButtons = new Set();

  // Method 1: Find by ID patterns
  const idPatterns = ['button[id^="altTog"]', 'a[id^="altTog"]', '[id^="altTog"]'];
  idPatterns.forEach(selector => {
    try {
      document.querySelectorAll(selector).forEach(el => allButtons.add(el));
    } catch (e) {}
  });

  // Method 2: Find all buttons and check their text content (find both show and hide for now)
  document.querySelectorAll('button').forEach(btn => {
    const text = btn.textContent.toLowerCase();
    if (text.includes('show') && (text.includes('alternate') || text.includes('alt'))) {
      allButtons.add(btn);
    }
  });

  // Method 3: Find all links that might toggle alternates
  document.querySelectorAll('a').forEach(link => {
    const text = link.textContent.toLowerCase();
    if (text.includes('show') && (text.includes('alternate') || text.includes('alt'))) {
      allButtons.add(link);
    }
  });

  // Method 4: Find buttons near "Class X:" labels
  document.querySelectorAll('[id^="classList"]').forEach(classList => {
    const buttons = classList.querySelectorAll('button, a');
    buttons.forEach(btn => {
      const text = btn.textContent.toLowerCase();
      if (text.includes('show') && (text.includes('alternate') || text.includes('alt'))) {
        allButtons.add(btn);
      }
    });
  });

  const altButtons = Array.from(allButtons);
  console.log(`\n=== Found ${altButtons.length} potential alternate toggle buttons ===`);
  altButtons.forEach((btn, idx) => {
    // Try to find which class this button belongs to by looking at nearby text
    let nearbyClass = 'unknown';
    let current = btn.parentElement;
    for (let i = 0; i < 5 && current; i++) {
      const text = current.textContent;
      const classMatch = text.match(/Class\s+\d+:\s+(\w+)/);
      if (classMatch) {
        nearbyClass = classMatch[1];
        break;
      }
      current = current.parentElement;
    }
    console.log(`  [${idx}] ${nearbyClass} - ID: ${btn.id || 'none'}, Tag: ${btn.tagName}, Text: "${btn.textContent.trim().substring(0, 50)}"`);
  });

  let expandedCount = 0;

  // Click buttons SEQUENTIALLY for reliability (one at a time ensures all open)
  for (const btn of altButtons) {
    // Check if button text contains "Show" (meaning it's collapsed)
    const btnText = btn.textContent.trim().toLowerCase();
    const hasShowText = btnText.includes('show');
    const hasHideText = btnText.includes('hide');

    // Also check for plus icon
    const plusIcon = btn.querySelector('.icon-plus') ||
                     btn.querySelector('[class*="plus"]') ||
                     (btn.innerHTML && btn.innerHTML.includes('icon-plus'));

    // Click if: has "Show" text, OR is an altTog button (but NOT if has "Hide" text)
    // The double-check below ensures we never click already-open buttons
    const shouldClick = hasShowText || (!hasHideText && btn.id && btn.id.startsWith('altTog')) || plusIcon;

    if (shouldClick) {
      // Try to identify which class this is for
      let classContext = 'unknown';
      let temp = btn.parentElement;
      for (let i = 0; i < 5 && temp; i++) {
        const classMatch = temp.textContent.match(/Class\s+\d+:\s+([\w\s&]+)/);
        if (classMatch) {
          classContext = classMatch[1];
          break;
        }
        temp = temp.parentElement;
      }

      console.log(`\n➤ CLICKING [${classContext}]: ${btn.id || 'no-id'} - "${btn.textContent.trim().substring(0, 40)}"`);

      // DOUBLE-CHECK: Never click if button says "Hide" (already open)
      const originalText = btn.textContent.trim();
      if (originalText.toLowerCase().includes('hide')) {
        console.log(`  ⊗ ABORT: Button already open (text has "Hide")`);
      } else {
        try {
          btn.click();
          expandedCount++;

          // Wait for toggle to complete (balanced: reliable but not too slow)
          await new Promise(resolve => setTimeout(resolve, 400));

          const newText = btn.textContent.trim();
          if (newText !== originalText) {
            console.log(`  ✓ Toggle successful: "${originalText}" → "${newText}"`);
          } else {
            console.log(`  ⚠️ Toggle may have failed (text unchanged)`);
          }
        } catch (e) {
          console.log(`  ✗ Click failed:`, e.message);
        }
      }
    } else {
      console.log(`  ⊗ Skipping ${btn.id || 'no-id'} - already expanded or not a toggle (text: "${btnText.substring(0, 30)}")`);
    }
  }

  console.log(`\n=== All ${expandedCount} alternate panels clicked ===`);

  // Small final delay to ensure all DOM updates are complete
  await new Promise(resolve => setTimeout(resolve, 500));
  console.log('✓ Ready to scan sections\n');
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
    'Biology': 'LIFESCI',
    'Education': 'EDUC',
    'Nursing': 'NURSING',
    'Arts and Architecture': 'ARTS&ARC'
    // Add more as needed
  };

  // Exact match
  if (subjectMap[subjectName]) {
    return subjectMap[subjectName];
  }

  // Try partial match (case insensitive)
  const lowerName = subjectName.toLowerCase();
  for (const [fullName, code] of Object.entries(subjectMap)) {
    if (fullName.toLowerCase().includes(lowerName) || lowerName.includes(fullName.toLowerCase())) {
      console.log(`    [getSubjectCode] Partial match: "${subjectName}" matched "${fullName}" -> "${code}"`);
      return code;
    }
  }

  // If it's already a code-like format (short, uppercase), return as-is
  if (subjectName.length <= 10 && subjectName === subjectName.toUpperCase()) {
    console.log(`    [getSubjectCode] Already a code: "${subjectName}"`);
    return subjectName;
  }

  // Fallback: return the original name
  console.log(`    [getSubjectCode] No match found for "${subjectName}", using as-is`);
  return subjectName;
}

function extractClasses() {
  // Extract all classes - enrolled sections are just one alternate among many
  // Users can switch from enrolled alternates to other open alternates

  const enrolledClasses = []; // Track which classes have enrolled sections
  const planClasses = []; // All classes with their alternates (including enrolled ones)

  // Build a map of class indices to class names FIRST
  const classNameMap = new Map();

  // Class names are in <p> tags with IDs like "crsLabel..."
  // Find all paragraphs with "Class X:" or "Alternate X:" pattern
  const allParagraphs = document.querySelectorAll('p[id^="crsLabel"]');
  console.log(`\n=== BUILDING CLASS NAME MAP ===`);
  console.log(`Found ${allParagraphs.length} class label paragraphs\n`);

  allParagraphs.forEach((p, index) => {
    const text = p.textContent;

    // Match both "Class X:" and "Alternate X:"
    const classMatch = text.match(/Class\s+(\d+):\s+(.+)/);
    const altMatch = text.match(/Alternate\s+(\d+):\s+(.+)/);
    const match = classMatch || altMatch;

    if (match) {
      const itemNum = match[1]; // "1", "2", etc
      const subject = match[2]; // "Statistics", "Mathematics", etc

      console.log(`[${index}] "${text.substring(0, 50)}"`);

      // Get the next sibling paragraph which should have the course number
      const nextP = p.nextElementSibling;
      if (nextP && nextP.tagName === 'P') {
        const courseText = nextP.textContent;
        console.log(`    Next: "${courseText.substring(0, 50)}"`);

        // Pattern: "20 - Introduction to..." or "A - Course Name" or just "A"
        // Match either numbers (20, 32B) or standalone letters (A, M)
        const courseMatch = courseText.match(/^([A-Z]|\d{1,3}[A-Z]?)\s*[-–—]/);

        if (courseMatch) {
          const courseNumber = courseMatch[1];
          // Create class code: subject abbreviation + number
          const subjectCode = getSubjectCode(subject);
          const className = `${subjectCode} ${courseNumber}`;

          // For alternates, use the row ID
          const rowId = p.id.replace('crsLabel', '');
          classNameMap.set(rowId, className);

          if (altMatch) {
            console.log(`    → Mapped: Alternate ${itemNum} (rowId: ${rowId}) → ${className}`);
          } else {
            // Also map using indices 0, 2, 4, 6... for regular classes
            const idx = (parseInt(itemNum) - 1) * 2;
            classNameMap.set(idx.toString(), className);
            console.log(`    → Mapped: Class ${itemNum} (ctrl${idx}) → ${className}`);
          }
        } else {
          console.log(`    ✗ No course number match in: "${courseText.substring(0, 40)}"`);
        }
      } else {
        console.log(`    ✗ No next sibling paragraph`);
      }
    }
  });

  console.log(`\n=== Built class map with ${classNameMap.size} entries ===\n`);

  // Find all table rows with 9 cells (section rows)
  const allSectionRows = Array.from(document.querySelectorAll('tr')).filter(row =>
    row.querySelectorAll('td').length === 9
  );

  console.log(`\n=== SCANNING FOR SECTION ROWS ===`);
  console.log(`Found ${allSectionRows.length} total section rows (9-cell tables)`);

  // Count rows in altPanel vs regular
  const rowsInAltPanel = allSectionRows.filter(row => row.closest('div[id^="altPanel"]')).length;
  const rowsInRegular = allSectionRows.length - rowsInAltPanel;
  console.log(`  - In altPanel: ${rowsInAltPanel} rows`);
  console.log(`  - Regular (not in altPanel): ${rowsInRegular} rows`);
  console.log(`===================================\n`);

  // Group sections by class and type (enrolled vs plan)
  const enrolledMap = new Map();
  const planMap = new Map();

  allSectionRows.forEach((row, rowIdx) => {
    const sectionData = extractSectionFromRow(row, classNameMap);

    if (!sectionData) {
      console.log(`[ROW ${rowIdx}] SKIPPED - extractSectionFromRow returned null`);
      return;
    }

    if (!sectionData.className) {
      console.log(`[ROW ${rowIdx}] SKIPPED - no className found`);
      return;
    }

    const { className, alternateCourseName, section, alternateNumber } = sectionData;

    console.log(`[ROW ${rowIdx}] PRIMARY: ${className}, Alt ${alternateNumber}: ${alternateCourseName} ${section.type} ${section.sectionNumber}`);

    // Check if this is enrolled (has icon-ok OR status says "Enrolled") AND NOT in an alternate panel
    const isInAlternatePanel = row.closest('div[id^="altPanel"]') !== null;
    const hasEnrollIcon = row.querySelector('.icon-ok') !== null;
    const statusText = sectionData.section.status.toLowerCase();
    const hasEnrolledStatus = statusText.includes('enrolled');
    const isEnrolled = (hasEnrollIcon || hasEnrolledStatus) && !isInAlternatePanel;

    // Mark the section as enrolled if it is
    section.isEnrolled = isEnrolled;

    if (isEnrolled) {
      // Track which classes have enrolled sections (for display purposes)
      if (!enrolledMap.has(className)) {
        enrolledMap.set(className, []);
      }
      enrolledMap.get(className).push(section);
      console.log(`  ✓ ENROLLED: ${className} ${section.type} ${section.sectionNumber}`);
    }

    // Add to Plan map - ALL sections (enrolled and plan) grouped by class and alternate
    if (!planMap.has(className)) {
      planMap.set(className, new Map()); // Map of alternate numbers to sections
    }
    const classAlternates = planMap.get(className);
    if (!classAlternates.has(alternateNumber)) {
      classAlternates.set(alternateNumber, {
        courseName: alternateCourseName,
        sections: []
      });
      console.log(`  → Created alternate: ${className} Alt ${alternateNumber} = ${alternateCourseName}`);
    }
    classAlternates.get(alternateNumber).sections.push(section);
    console.log(`  → Added section to ${className} Alt ${alternateNumber} (${alternateCourseName}): ${section.type} ${section.sectionNumber}`);

    if (isEnrolled) {
      console.log(`  → Also added to planMap[${className}][Alt ${alternateNumber}]`);
    } else if (alternateNumber === 0) {
      console.log(`  ○ Added to planMap[${className}][Primary]`);
    } else {
      console.log(`  ○ Added to planMap[${className}][Alt ${alternateNumber}]`);
    }
  });

  // Convert maps to arrays
  enrolledMap.forEach((sections, className) => {
    enrolledClasses.push({ name: className, sections, type: 'enrolled' });
  });

  // Convert planMap (Map<className, Map<altNum, sections[]>>) to array
  planMap.forEach((alternatesMap, className) => {
    console.log(`\n[ALTERNATE DEBUG] Processing ${className}`);
    console.log(`  Raw alternates map has ${alternatesMap.size} entries`);

    // Convert the alternates map to an array of alternate objects
    const alternates = [];
    alternatesMap.forEach((altData, altNumber) => {
      console.log(`  → RAW Alternate ${altNumber} (${altData.courseName}): ${altData.sections.length} sections`);
      altData.sections.forEach(sec => {
        console.log(`      - ${sec.type} ${sec.sectionNumber} (${sec.status})`);
      });

      alternates.push({
        alternateNumber: altNumber,
        courseName: altData.courseName,
        sections: altData.sections
      });
    });

    // Sort alternates by number (0 first, then 1, 2, 3...)
    alternates.sort((a, b) => a.alternateNumber - b.alternateNumber);

    console.log(`  Before renumbering: ${alternates.map(a => a.alternateNumber).join(', ')}`);

    // DON'T RENUMBER - keep original alternate numbers to debug matching
    // RENUMBER alternates sequentially starting from 0
    // This fixes any gaps in the numbering (e.g., 0, 2, 4 -> 0, 1, 2)
    // alternates.forEach((alt, idx) => {
    //   const oldNum = alt.alternateNumber;
    //   alt.alternateNumber = idx;
    //   if (oldNum !== idx) {
    //     console.log(`  Renumbered: ${oldNum} → ${idx}`);
    //   }
    // });

    console.log(`  Final alternate numbers: ${alternates.map(a => a.alternateNumber).join(', ')}`);
    console.log(`  Total count: ${alternates.length} alternates`);

    planClasses.push({
      name: className,
      alternates: alternates, // Array of {alternateNumber, sections[]}
      type: 'plan'
    });
  });

  console.log(`\n=== EXTRACTION SUMMARY ===`);
  console.log(`Study List (Enrolled): ${enrolledClasses.length} classes`);
  enrolledClasses.forEach(cls => {
    console.log(`  - ${cls.name}: ${cls.sections.length} sections`);
  });
  console.log(`Plan: ${planClasses.length} classes`);
  planClasses.forEach(cls => {
    const totalSections = cls.alternates.reduce((sum, alt) => sum + alt.sections.length, 0);
    console.log(`  - ${cls.name}: ${cls.alternates.length} alternates, ${totalSections} total sections`);
    cls.alternates.forEach(alt => {
      const altLabel = alt.alternateNumber === 0 ? 'Primary' : `Alt ${alt.alternateNumber}`;
      console.log(`      ${altLabel}: ${alt.sections.length} sections`);
    });
  });
  console.log(`=========================\n`);

  return { enrolledClasses, planClasses };
}

function extractSectionFromRow(row, classNameMap) {
  try {
    const cells = Array.from(row.querySelectorAll('td'));

    // Section rows have 9 cells - skip other rows
    if (cells.length !== 9) {
      // Don't log this - too noisy
      return null;
    }

    // Extract data from cells
    const sectionText = cells[1]?.textContent.trim(); // "Lec 1", "Dis 1D"
    const statusText = cells[2]?.textContent.trim(); // "Enrolled", "Open", "Closed", "Waitlist"
    const daysText = cells[4]?.textContent.trim(); // "MW", "MWF", "R"
    const timeText = cells[5]?.textContent.trim(); // "11am-12:15pm"
    const locationText = cells[6]?.textContent.trim();
    const unitsText = cells[7]?.textContent.trim();

    // Determine className - try multiple strategies
    let className = null;
    let fromAlternate = false;

    // Check if we're in an alternate panel FIRST
    const altPanel = row.closest('div[id^="altPanel"]');

    if (altPanel) {
      // Strategy A: We're in an alternate panel - find PRIMARY class that owns this panel
      // Panel ID format: altPanel-25668586 where 25668586 is the primary class label ID
      const panelId = altPanel.id; // e.g., "altPanel-25668586"
      const primaryClassLabelId = panelId.replace('altPanel-', ''); // "25668586"

      // Look up the PRIMARY class name from this label ID
      className = classNameMap.get(primaryClassLabelId);

      if (className) {
        fromAlternate = true;
        console.log(`  [ALT STRATEGY] Panel ${panelId} belongs to PRIMARY class: ${className} (from label ${primaryClassLabelId})`);
      } else {
        // Fallback: try finding from closest label
        const labels = Array.from(altPanel.querySelectorAll('p[id^="crsLabel"]'));

        // Find the closest label that comes BEFORE this row
        let closestLabel = null;
        let closestDistance = Infinity;

        for (const label of labels) {
          const position = label.compareDocumentPosition(row);
          const labelBeforeRow = (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

          if (labelBeforeRow) {
            const allElements = Array.from(altPanel.querySelectorAll('*'));
            const labelIdx = allElements.indexOf(label);
            const rowIdx = allElements.indexOf(row);
            const distance = rowIdx - labelIdx;

            if (distance > 0 && distance < closestDistance) {
              closestDistance = distance;
              closestLabel = label;
            }
          }
        }

        if (closestLabel) {
          // This gives us the ALTERNATE's course name, but we need the PRIMARY
          const labelId = closestLabel.id.replace('crsLabel', '');
          console.warn(`  [FALLBACK] Using alternate label ${closestLabel.id}, but need primary class!`);
        }
      }
    } else {
      // Strategy B: Not in alternate panel - use row ID (for primary classes)
      const rowId = row.id || '';
      const rowIdMatch = rowId.match(/ctrl(\d+)_sectionListView/);
      if (rowIdMatch) {
        className = classNameMap.get(rowIdMatch[1]);
        console.log(`  [PRIMARY STRATEGY] Found className from row ID ctrl${rowIdMatch[1]}: ${className}`);
      }
    }

    if (!className) {
      const rowIdShort = (row.id || '').substring(0, 70);
      console.log(`    REJECT (no className): Row ${rowIdShort}`);
      return null;
    }

    console.log(`\n[EXTRACT DEBUG] Processing section in ${fromAlternate ? 'ALTERNATE' : 'PRIMARY'} for class: ${className}`);
    console.log(`  Section: ${sectionText}`);
    console.log(`  Row ID: ${row.id || 'none'}`);
    console.log(`  In altPanel: ${altPanel ? altPanel.id : 'NO'}`);

    // Determine which alternate this section belongs to AND the alternate's course name
    let alternateNumber = 0; // 0 = primary/main plan, 1+ = alternates
    let alternateCourseName = className; // For alternates, this will be different from className

    if (altPanel) {
      // This section is within an alternate panel
      // Extract the subject code from className (e.g., "STATS" from "STATS 20")
      const classSubject = className.split(' ')[0]; // "STATS", "CLUSTER", "MATH", etc.

      console.log(`  Searching for Alternate label matching subject: ${classSubject}...`);

      // Find the closest "Alternate X: Subject" label that comes BEFORE this row
      const allLabels = Array.from(altPanel.querySelectorAll('p[id^="crsLabel"]'));
      let closestLabel = null;
      let closestDistance = Infinity;

      for (const label of allLabels) {
        const labelText = label.textContent;
        const altMatch = labelText.match(/Alternate\s+(\d+):\s*(.+)/);

        if (altMatch) {
          const altNum = parseInt(altMatch[1]);
          const labelSubject = altMatch[2].trim();
          const labelSubjectCode = getSubjectCode(labelSubject);

          // Get the next sibling to find the course number
          const nextP = label.nextElementSibling;
          let alternateCourseFullName = labelSubjectCode; // Default

          if (nextP && nextP.tagName === 'P') {
            const courseText = nextP.textContent;
            const courseMatch = courseText.match(/^([A-Z]|\d{1,3}[A-Z]?)\s*[-–—]/);
            if (courseMatch) {
              const courseNumber = courseMatch[1];
              alternateCourseFullName = `${labelSubjectCode} ${courseNumber}`;
            }
          }

          // Check if label comes before row in DOM
          const position = label.compareDocumentPosition(row);
          const labelBeforeRow = (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

          if (labelBeforeRow) {
            // Calculate "distance" by counting elements between label and row
            const allElements = Array.from(altPanel.querySelectorAll('*'));
            const labelIdx = allElements.indexOf(label);
            const rowIdx = allElements.indexOf(row);
            const distance = rowIdx - labelIdx;

            if (distance > 0 && distance < closestDistance) {
              closestDistance = distance;
              closestLabel = {
                number: altNum,
                text: labelText,
                distance,
                courseName: alternateCourseFullName
              };
              console.log(`    Candidate: Alt ${altNum} = ${alternateCourseFullName} (distance: ${distance})`);
            }
          }
        }
      }

      if (closestLabel) {
        alternateNumber = closestLabel.number;
        alternateCourseName = closestLabel.courseName;
        console.log(`  ✓ MATCHED: Alt ${alternateNumber} = ${alternateCourseName} (for primary class ${className})`);
      } else {
        console.warn(`  ⚠️ No matching Alternate label found - this shouldn't happen!`);
        console.warn(`  ⚠️ Section in altPanel but can't find its alternate number`);
        return null;
      }
    } else {
      console.log(`  → Primary plan (not in altPanel)`);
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
      const rowIdShort = (row.id || '').substring(0, 60);
      console.log(`    REJECT (no days): Row ${rowIdShort}, days="${daysText}", section="${sectionText}"`);
      return null;
    }

    // Parse time with new format
    const timeMatch = timeText.match(/(\d{1,2}(?::\d{2})?[ap]m)\s*-\s*(\d{1,2}(?::\d{2})?[ap]m)/i);
    if (!timeMatch) {
      const rowIdShort = (row.id || '').substring(0, 60);
      console.log(`    REJECT (no time): Row ${rowIdShort}, time="${timeText}", section="${sectionText}"`);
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

    console.log(`✓ Extracted: ${className} Alt ${alternateNumber} (${alternateCourseName}) ${type} ${sectionNumber}, ${days.join('')} ${startTime}-${endTime}`);

    return {
      className, // PRIMARY class name (e.g., EDUC 10)
      alternateCourseName, // Course name for this alternate (e.g., EDUC 35)
      section,
      alternateNumber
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
    if (char === 'M') {
      days.push('M');
    }
    else if (char === 'T') {
      // Check if next char is 'R' for Thursday
      if (i + 1 < cleaned.length && cleaned[i + 1] === 'R') {
        // TR means Tuesday AND Thursday
        days.push('T'); // Tuesday
        days.push('R'); // Thursday
        i++; // Skip the 'R' since we already processed it
      } else {
        // Just T means Tuesday
        days.push('T');
      }
    }
    else if (char === 'W') {
      days.push('W');
    }
    else if (char === 'R') {
      // Standalone R means Thursday (only if not already processed as part of TR)
      if (i === 0 || cleaned[i - 1] !== 'T') {
        days.push('R');
      }
    }
    else if (char === 'F') {
      days.push('F');
    }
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
    // Show currently enrolled classes (can be changed)
    if (enrolledClasses.length > 0) {
      html += `<div class="eh-section" style="border-left-color: #10b981;">
        <div class="eh-section-title">✅ Currently Enrolled (Changeable)</div>
        <div style="font-size: 10px; color: #6b7280; margin-bottom: 8px;">
          These are your current enrollments. You can switch to other alternates if they're open.
        </div>`;

      enrolledClasses.forEach(cls => {
        html += `<div style="margin-bottom: 8px;">
          <strong style="font-size: 11px;">${cls.name}</strong>`;

        cls.sections.forEach(sec => {
          const daysStr = sec.schedule.days.join('');
          html += `<div class="eh-class" style="padding-left: 12px; font-size: 10px;">
            ${sec.type} ${sec.sectionNumber}: ${daysStr} ${sec.schedule.startTime}-${sec.schedule.endTime}
            <span style="background: #10b981; color: white; padding: 2px 6px; border-radius: 3px; font-size: 8px; margin-left: 4px;">ENROLLED</span>
          </div>`;
        });

        html += '</div>';
      });

      html += '</div>';
    }

    // SMART COMPATIBILITY ANALYSIS
    if (planClasses.length > 0) {
      const enrolledSections = enrolledClasses.flatMap(cls => cls.sections);

      // Analyze each plan class
      planClasses.forEach(planClass => {
        // Count only true alternates (exclude primary plan which has alternateNumber 0)
        const trueAlternatesCount = planClass.alternates.filter(alt => alt.alternateNumber > 0).length;

        html += `<div class="eh-section" style="border-left-color: #3b82f6; margin-top: 16px;">
          <div class="eh-section-title">📋 ${planClass.name}</div>
          <div style="font-size: 10px; color: #6b7280; margin-bottom: 8px;">
            Total: ${trueAlternatesCount} alternate${trueAlternatesCount !== 1 ? 's' : ''} found
          </div>`;

        // Check each alternate for conflicts with enrolled
        const viableAlternates = [];
        const blockedAlternates = [];

        planClass.alternates.forEach(alt => {
          console.log(`\n[DISPLAY] Processing ${planClass.name} Alt ${alt.alternateNumber}:`);
          console.log(`  courseName: ${alt.courseName}`);
          console.log(`  sections: ${alt.sections.length}`);
          alt.sections.forEach(sec => {
            console.log(`    - ${sec.type} ${sec.sectionNumber}: ${sec.status} (enrolled: ${sec.isEnrolled})`);
          });

          const altLabel = alt.alternateNumber === 0 ? `${planClass.name} Primary Plan` : `${alt.courseName} (Alt ${alt.alternateNumber} for ${planClass.name})`;

          // Check if this alternate is currently enrolled
          // Either all sections are marked as enrolled, OR the alternate course name matches an enrolled class
          const isEnrolled = alt.sections.every(sec => sec.isEnrolled) ||
                             enrolledClasses.some(enrolled => enrolled.name === alt.courseName);

          // Check if all sections are open (or enrolled - enrolled sections count as "available")
          const allOpen = alt.sections.every(sec => {
            // Multiple patterns for "open" status:
            // - "Open: X of Y Left"
            // - "Enrolled: X of Y Left" (has seats available)
            // - Actually enrolled by user
            return sec.status === 'Open' ||
                   sec.status.startsWith('Open') ||
                   sec.status.includes('Left') || // "X of Y Left" indicates availability
                   sec.isEnrolled;
          });

          // Check conflicts with OTHER enrolled classes (not this one)
          let hasConflict = false;
          let conflictDetail = '';

          for (const planSec of alt.sections) {
            for (const enrolledSec of enrolledSections) {
              // Skip if this alternate IS the enrolled class (e.g., EDUC 35 alternate matches EDUC 35 enrolled)
              const enrolledClass = enrolledClasses.find(c => c.sections.includes(enrolledSec));
              if (enrolledClass.name === planClass.name || enrolledClass.name === alt.courseName) continue;

              if (hasTimeConflict(planSec, enrolledSec)) {
                hasConflict = true;
                conflictDetail = `${planSec.type} ${planSec.sectionNumber} conflicts with ${enrolledClass.name} ${enrolledSec.type} ${enrolledSec.sectionNumber} (${enrolledSec.schedule.days.join('')} ${enrolledSec.schedule.startTime})`;
                break;
              }
            }
            if (hasConflict) break;
          }

          const status = !allOpen ? 'CLOSED' : hasConflict ? 'CONFLICT' : 'VIABLE';
          console.log(`  → Status: ${status} (allOpen: ${allOpen}, hasConflict: ${hasConflict})`);

          if (status === 'VIABLE') {
            console.log(`  → Adding to VIABLE alternates`);
            viableAlternates.push({ alt, altLabel, isEnrolled });
          } else {
            console.log(`  → Adding to BLOCKED alternates (reason: ${!allOpen ? 'Class full' : conflictDetail})`);
            blockedAlternates.push({ alt, altLabel, reason: !allOpen ? 'Class full' : conflictDetail, isEnrolled });
          }
        });

        console.log(`\n[DISPLAY SUMMARY for ${planClass.name}]`);
        console.log(`  Viable alternates: ${viableAlternates.length}`);
        viableAlternates.forEach(v => console.log(`    - ${v.altLabel}`));
        console.log(`  Blocked alternates: ${blockedAlternates.length}`);
        blockedAlternates.forEach(b => console.log(`    - ${b.altLabel} (${b.reason})`));

        // Show viable alternates
        if (viableAlternates.length > 0) {
          html += `<div style="background: #ecfdf5; padding: 10px; border-radius: 6px; margin-bottom: 10px;">
            <div style="font-size: 11px; font-weight: 600; color: #059669; margin-bottom: 6px;">
              ✔ ${viableAlternates.length} Viable Option${viableAlternates.length > 1 ? 's' : ''}
            </div>`;

          viableAlternates.forEach(({ alt, altLabel, isEnrolled }) => {
            const enrolledBadge = isEnrolled ? ' <span style="background: #10b981; color: white; padding: 1px 4px; border-radius: 3px; font-size: 8px;">CURRENT</span>' : '';
            const courseLabel = alt.alternateNumber === 0 ? altLabel : `${alt.courseName} (Alternate ${alt.alternateNumber})`;

            html += `<div style="margin: 6px 0; padding: 6px; background: ${isEnrolled ? '#d1fae5' : 'white'}; border-radius: 4px; border-left: 3px solid ${isEnrolled ? '#047857' : '#10b981'};">
              <div style="font-size: 10px; font-weight: 600; color: #047857;">${courseLabel}${enrolledBadge}</div>`;

            alt.sections.forEach(sec => {
              const daysStr = sec.schedule.days.join('');
              const seatInfo = sec.status.match(/(\d+)\s+of\s+(\d+)\s+Left/);
              const seatCount = seatInfo ? ` (${seatInfo[1]}/${seatInfo[2]} left)` : '';

              html += `<div style="font-size: 9px; color: #065f46; padding-left: 8px;">
                • ${sec.type} ${sec.sectionNumber}: ${daysStr} ${sec.schedule.startTime}-${sec.schedule.endTime}${seatCount}
              </div>`;
            });

            html += '</div>';
          });

          html += '</div>';
        }

        // Show blocked alternates
        if (blockedAlternates.length > 0) {
          html += `<div style="background: #fef2f2; padding: 10px; border-radius: 6px;">
            <div style="font-size: 11px; font-weight: 600; color: #dc2626; margin-bottom: 6px;">
              ❌ Unavailable: Full or Conflict
            </div>`;

          blockedAlternates.forEach(({ alt, altLabel, reason }) => {
            const courseLabel = alt.alternateNumber === 0 ? altLabel : `${alt.courseName} (Alternate ${alt.alternateNumber})`;
            html += `<div style="margin: 4px 0; padding: 4px; font-size: 9px; color: #991b1b;">
              ${courseLabel}: ${reason}
            </div>`;
          });

          html += '</div>';
        }

        html += '</div>';
      });

      // GENERATE COMPATIBLE ENROLLMENT PLANS
      const validCombos = findValidPlanCombinations(planClasses, enrolledSections);

      if (validCombos.length > 0) {
        html += `<div class="eh-section" style="border-left-color: #8b5cf6; margin-top: 16px;">
          <div class="eh-section-title">⭐ ${validCombos.length} Enrollment Plan${validCombos.length > 1 ? 's' : ''} Found</div>
          <div style="font-size: 10px; color: #6b7280; margin-bottom: 8px;">
            Showing all ${validCombos.length} combinations without time conflicts:
          </div>`;

        const displayLimit = validCombos.length; // Show ALL plans

        for (let i = 0; i < displayLimit; i++) {
          const { sections, alternateLabels } = validCombos[i];

          // Build plan label
          const planLetter = String.fromCharCode(65 + i); // A, B, C...

          // Determine which classes are being dropped/replaced
          const planClassNamesInCombo = alternateLabels.map(alt => alt.className);

          // Find dropped ENROLLED classes
          const droppedEnrolledClasses = enrolledClasses.filter(enrolled =>
            !planClassNamesInCombo.includes(enrolled.name)
          );

          // Find dropped PLANNED classes (from all 6 classes in planner)
          const allPlannedClassNames = planClasses.map(pc => pc.name);
          const droppedPlannedClasses = allPlannedClassNames.filter(plannedName =>
            !planClassNamesInCombo.includes(plannedName)
          );

          console.log(`\n[PLAN ${planLetter}] All planned classes: ${allPlannedClassNames.join(', ')}`);
          console.log(`[PLAN ${planLetter}] Enrolled classes: ${enrolledClasses.map(e => e.name).join(', ')}`);
          console.log(`[PLAN ${planLetter}] Classes in this plan: ${planClassNamesInCombo.join(', ')}`);
          console.log(`[PLAN ${planLetter}] Dropped enrolled: ${droppedEnrolledClasses.map(d => d.name).join(', ') || 'none'}`);
          console.log(`[PLAN ${planLetter}] Dropped planned: ${droppedPlannedClasses.join(', ') || 'none'}`);

          // Determine which enrolled classes are being kept vs switched
          const switchedClasses = [];
          const keptClasses = [];

          enrolledClasses.forEach(enrolled => {
            const planAlt = alternateLabels.find(alt => alt.className === enrolled.name);
            if (planAlt) {
              // Check if the plan uses the same sections as enrolled
              const planClassSections = sections.filter(sec => {
                // Check if this section belongs to this class
                return sec.type && enrolled.sections.some(enrolledSec =>
                  enrolledSec.type === sec.type && enrolledSec.sectionNumber === sec.sectionNumber
                );
              });

              if (planClassSections.length === 0) {
                // Different alternate
                switchedClasses.push({ name: enrolled.name, toAlt: planAlt.altNumber });
              } else {
                keptClasses.push(enrolled.name);
              }
            }
          });

          html += `<div style="margin-bottom: 10px; padding: 10px; background: white; border-radius: 6px; border-left: 4px solid #8b5cf6;">
            <div style="font-weight: 700; font-size: 11px; color: #7c3aed; margin-bottom: 6px;">
              🟢 PLAN ${planLetter}
            </div>`;

          // ALWAYS show dropped/kept status for transparency
          if (droppedPlannedClasses.length > 0) {
            html += `<div style="background: #fef2f2; padding: 8px; border-radius: 4px; margin-bottom: 6px; border: 1px solid #fca5a5;">
              <div style="font-size: 10px; font-weight: 700; color: #991b1b; margin-bottom: 3px;">⚠️ DROPS ${droppedPlannedClasses.length} Planned Class${droppedPlannedClasses.length > 1 ? 'es' : ''}:</div>
              <div style="font-size: 10px; color: #7f1d1d; font-weight: 600;">${droppedPlannedClasses.join(', ')}</div>
            </div>`;
          }

          // Show enrollment status separately
          if (enrolledClasses.length > 0) {
            if (droppedEnrolledClasses.length > 0) {
              html += `<div style="background: #fff7ed; padding: 6px; border-radius: 4px; margin-bottom: 6px;">
                <div style="font-size: 9px; color: #ea580c;">Unenrolls from: ${droppedEnrolledClasses.map(c => c.name).join(', ')}</div>
              </div>`;
            } else {
              html += `<div style="background: #ecfdf5; padding: 6px; border-radius: 4px; margin-bottom: 6px;">
                <div style="font-size: 9px; color: #059669;">✓ Keeps all ${enrolledClasses.length} enrolled classes</div>
              </div>`;
            }
          }

          // Show switched classes if any
          if (switchedClasses.length > 0) {
            html += `<div style="background: #fef9c3; padding: 6px; border-radius: 4px; margin-bottom: 6px;">
              <div style="font-size: 9px; font-weight: 600; color: #854d0e; margin-bottom: 2px;">🔄 Switches to different alternates:</div>
              <div style="font-size: 9px; color: #713f12;">${switchedClasses.map(s => `${s.name} → Alt ${s.toAlt}`).join(', ')}</div>
            </div>`;
          }

          // Group by class and show
          alternateLabels.forEach((altInfo, idx) => {
            const classSections = sections.filter((_, secIdx) => {
              // Rough grouping - assuming sections are ordered by class
              const startIdx = alternateLabels.slice(0, idx).reduce((sum, a) => sum + 2, 0);
              const endIdx = startIdx + 2;
              return secIdx >= startIdx && secIdx < endIdx;
            });

            const altLabel = altInfo.altNumber === 0 ? 'Primary' : `Alt ${altInfo.altNumber}`;
            html += `<div style="font-size: 10px; color: #4c1d95; margin: 3px 0;">
              <strong>${altInfo.className} ${altLabel}:</strong>`;

            classSections.forEach(sec => {
              const daysStr = sec.schedule.days.join('');
              html += ` ${sec.type} ${sec.sectionNumber} (${daysStr} ${sec.schedule.startTime})`;
            });

            html += '</div>';
          });

          html += '</div>';
        }

        // Removed displayLimit message since we show all plans now

        html += '</div>';
      } else {
        // No compatible plans - show "What If" scenarios
        html += `<div class="eh-section" style="border-left-color: #f59e0b; margin-top: 16px;">
          <div style="background: #fef3c7; padding: 12px; border-radius: 6px;">
            <div style="font-size: 11px; font-weight: 600; color: #92400e; margin-bottom: 4px;">
              ⚠️ No Compatible Plans Found
            </div>
            <div style="font-size: 10px; color: #78350f;">
              All plan combinations conflict with your enrolled classes or each other.
            </div>
          </div>
        </div>`;

        // Generate "What If" scenarios by trying to drop each enrolled class
        html += `<div class="eh-section" style="border-left-color: #8b5cf6; margin-top: 16px;">
          <div class="eh-section-title">💭 What If Plans</div>
          <div style="font-size: 10px; color: #6b7280; margin-bottom: 8px;">
            Scenarios if you drop an enrolled class:
          </div>`;

        let foundWhatIfScenarios = false;

        // Try removing each enrolled class one by one
        enrolledClasses.forEach(droppedClass => {
          // Get enrolled sections WITHOUT this class
          const remainingEnrolledSections = enrolledSections.filter(sec => {
            const secClass = enrolledClasses.find(c => c.sections.includes(sec));
            return secClass.name !== droppedClass.name;
          });

          // Find valid combinations without this enrolled class
          const whatIfCombos = findValidPlanCombinations(planClasses, remainingEnrolledSections);

          if (whatIfCombos.length > 0) {
            foundWhatIfScenarios = true;
            html += `<div style="background: #f3e8ff; padding: 10px; border-radius: 6px; margin-bottom: 10px;">
              <div style="font-size: 11px; font-weight: 600; color: #6b21a8; margin-bottom: 6px;">
                🔄 If you drop ${droppedClass.name}: ${whatIfCombos.length} plan${whatIfCombos.length > 1 ? 's' : ''} available
              </div>`;

            // Show first 3 what-if plans
            const displayLimit = Math.min(3, whatIfCombos.length);
            for (let i = 0; i < displayLimit; i++) {
              const { sections, alternateLabels } = whatIfCombos[i];
              const planLetter = String.fromCharCode(65 + i);

              html += `<div style="background: white; padding: 6px; border-radius: 4px; margin: 6px 0; border-left: 3px solid #a78bfa;">
                <div style="font-size: 10px; font-weight: 600; color: #7c3aed; margin-bottom: 4px;">Plan ${planLetter}:</div>`;

              alternateLabels.forEach(altInfo => {
                const altLabel = altInfo.altNumber === 0 ? 'Primary' : `Alt ${altInfo.altNumber}`;
                html += `<div style="font-size: 9px; color: #6b21a8; margin: 2px 0;">
                  • ${altInfo.className} ${altLabel}${altInfo.courseName !== altInfo.className ? ` (${altInfo.courseName})` : ''}
                </div>`;
              });

              html += '</div>';
            }

            if (whatIfCombos.length > displayLimit) {
              html += `<div style="font-size: 9px; color: #7c3aed; font-style: italic; margin-top: 4px;">
                +${whatIfCombos.length - displayLimit} more plan${whatIfCombos.length - displayLimit > 1 ? 's' : ''}
              </div>`;
            }

            html += '</div>';
          }
        });

        if (!foundWhatIfScenarios) {
          html += `<div style="font-size: 10px; color: #6b7280; font-style: italic; padding: 10px;">
            No viable scenarios found even after dropping enrolled classes.
          </div>`;
        }

        html += '</div>';
      }
    }

    html += '<div style="font-size: 9px; color: #9ca3af; text-align: center; margin-top: 8px; padding: 2px;">Auto-refreshing every second...</div>';
  }

  updateContent(html);
}

function findValidPlanCombinations(planClasses, enrolledSections) {
  // Find combinations by picking one alternate from each plan class
  // Alternates are now properly extracted from the UCLA page

  const MAX_COMBINATIONS = 1000; // Increased limit to find more plans
  const validCombinations = [];

  console.log(`\n=== GENERATING ENROLLMENT PLANS ===`);
  console.log(`Plan classes: ${planClasses.length}`);
  planClasses.forEach(cls => {
    console.log(`  ${cls.name}: ${cls.alternates.length} alternates`);
  });

  // Filter to only open alternates (or enrolled - enrolled sections count as available)
  const openPlanClasses = planClasses.map(cls => {
    const openAlts = cls.alternates.filter(alt => {
      // Check if all sections in this alternate are open OR enrolled
      const allOpen = alt.sections.every(sec =>
        sec.status === 'Open' ||
        sec.status.startsWith('Open') ||
        sec.status.includes('Left') || // "X of Y Left" indicates availability
        sec.isEnrolled
      );

      if (!allOpen) {
        console.log(`    ${cls.name} Alt ${alt.alternateNumber} BLOCKED: ${alt.sections.map(s => `${s.type} ${s.status}`).join(', ')}`);
      }

      return allOpen;
    });

    return {
      name: cls.name,
      alternates: openAlts
    };
  }).filter(cls => cls.alternates.length > 0);

  console.log(`\nClasses with open alternates: ${openPlanClasses.length}`);
  openPlanClasses.forEach(cls => {
    console.log(`  ${cls.name}: ${cls.alternates.length} open alternates (out of ${planClasses.find(p => p.name === cls.name)?.alternates.length || 0} total)`);
    cls.alternates.forEach(alt => {
      console.log(`    Alt ${alt.alternateNumber}: ${alt.sections.map(s => `${s.type} ${s.status.substring(0, 15)}`).join(', ')}`);
    });
  });

  // Track statistics
  let totalCombinationsTried = 0;
  let conflictsFound = 0;

  // Recursively generate combinations by picking one alternate from each class
  function generateCombinations(classIndex, currentCombination, alternateLabels) {
    if (validCombinations.length >= MAX_COMBINATIONS) {
      return;
    }

    if (classIndex === openPlanClasses.length) {
      totalCombinationsTried++;

      // We've picked one alternate from each class, now validate
      const allSections = currentCombination.flatMap(alt => alt.sections);

      // Check conflicts between sections from DIFFERENT classes
      // We pick one alternate per class, so sections within the same class won't conflict
      // We need to track which class each section belongs to
      let sectionIndex = 0;
      const sectionsWithClass = [];

      currentCombination.forEach((alt, classIdx) => {
        alt.sections.forEach(sec => {
          sectionsWithClass.push({
            section: sec,
            classIndex: classIdx,
            className: openPlanClasses[classIdx].name
          });
        });
      });

      // Check conflicts between sections from different classes
      for (let i = 0; i < sectionsWithClass.length; i++) {
        for (let j = i + 1; j < sectionsWithClass.length; j++) {
          // Only check conflicts if they're from different classes
          if (sectionsWithClass[i].classIndex !== sectionsWithClass[j].classIndex) {
            if (hasTimeConflict(sectionsWithClass[i].section, sectionsWithClass[j].section)) {
              conflictsFound++;
              if (validCombinations.length < 3) {
                // Log first few conflicts for debugging
                const sec1 = sectionsWithClass[i];
                const sec2 = sectionsWithClass[j];
                console.log(`  ❌ Conflict: ${sec1.className} ${sec1.section.type} ${sec1.section.sectionNumber} (${sec1.section.schedule.days.join('')} ${sec1.section.schedule.startTime}) vs ${sec2.className} ${sec2.section.type} ${sec2.section.sectionNumber} (${sec2.section.schedule.days.join('')} ${sec2.section.schedule.startTime})`);
              }
              return; // Invalid - sections from different classes conflict
            }
          }
        }
      }

      // Valid combination!
      validCombinations.push({
        sections: allSections,
        alternateLabels: [...alternateLabels]
      });

      // Log valid combinations
      const comboDesc = alternateLabels.map(a => `${a.className} Alt${a.altNumber}`).join(' + ');
      console.log(`  ✅ Valid Plan ${validCombinations.length}: ${comboDesc}`);
      return;
    }

    const currentClass = openPlanClasses[classIndex];

    // Try each alternate for this class
    for (const alternate of currentClass.alternates) {
      if (validCombinations.length >= MAX_COMBINATIONS) {
        break;
      }

      currentCombination.push(alternate);
      alternateLabels.push({
        className: currentClass.name,
        altNumber: alternate.alternateNumber
      });

      generateCombinations(classIndex + 1, currentCombination, alternateLabels);

      currentCombination.pop();
      alternateLabels.pop();
    }
  }

  generateCombinations(0, [], []);

  console.log(`\n=== PLAN GENERATION STATISTICS ===`);
  console.log(`Total combinations tried: ${totalCombinationsTried}`);
  console.log(`Combinations with conflicts: ${conflictsFound}`);
  console.log(`Valid plans found: ${validCombinations.length}`);

  if (validCombinations.length === 0) {
    console.log(`\n⚠️ NO VALID PLANS - All combinations have time conflicts`);
  } else if (validCombinations.length < 5) {
    console.log(`\n⚠️ FEW VALID PLANS - Most alternates conflict with each other`);
    console.log(`Consider checking if your enrolled classes have many time conflicts`);
  }

  console.log(`===================================\n`);
  return validCombinations;
}

function updateContent(html) {
  const content = document.getElementById('eh-content');
  if (content) content.innerHTML = html;
}
