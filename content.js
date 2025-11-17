console.log('UCLA Enrollment Helper v3.0: Loaded');

// ===== CONFIGURATION =====
const REFRESH_RATE = 1000; // 1 second
const MAX_PLANS = 10; // Maximum backup plans to generate

// ===== STATE =====
let monitoring = false;
let monitorInterval = null;
let previousClassData = null;
let collapsedPlans = new Set(); // Track which plans are collapsed

// ===== INITIALIZATION =====
setTimeout(init, 2000);

function init() {
  console.log('Initializing UCLA Enrollment Helper...');
  createUI();
}

// ===== UI CREATION =====
function createUI() {
  const panel = document.createElement('div');
  panel.id = 'enrollment-helper-panel';
  panel.innerHTML = `
    <div class="eh-header">
      <div class="eh-title">⚡ Enrollment Helper</div>
      <button id="eh-toggle" class="eh-btn-primary">Start Monitor</button>
    </div>
    <div id="eh-content" class="eh-content">
      <div class="eh-status">Click "Start Monitor" to analyze your schedule</div>
    </div>
  `;

  const style = document.createElement('style');
  style.textContent = `
    #enrollment-helper-panel {
      position: fixed;
      top: 20px;
      right: 20px;
      width: 320px;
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

    .eh-plan {
      margin-bottom: 12px;
      border-radius: 8px;
      overflow: hidden;
      border: 2px solid #e5e7eb;
      background: white;
    }

    .eh-plan.plan-success {
      border-color: #10b981;
    }

    .eh-plan.plan-warning {
      border-color: #f59e0b;
    }

    .eh-plan.plan-error {
      border-color: #ef4444;
    }

    .eh-plan-header {
      padding: 12px;
      cursor: pointer;
      user-select: none;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-weight: 600;
      font-size: 13px;
    }

    .eh-plan.plan-success .eh-plan-header {
      background: #d1fae5;
      color: #065f46;
    }

    .eh-plan.plan-warning .eh-plan-header {
      background: #fef3c7;
      color: #92400e;
    }

    .eh-plan.plan-error .eh-plan-header {
      background: #fee2e2;
      color: #991b1b;
    }

    .eh-plan-body {
      padding: 12px;
      border-top: 1px solid #e5e7eb;
      font-size: 12px;
      color: #4b5563;
      display: none;
    }

    .eh-plan-body.expanded {
      display: block;
    }

    .eh-swap {
      padding: 6px 0;
      padding-left: 12px;
      border-left: 2px solid #d1d5db;
      margin: 4px 0;
    }

    .eh-toggle-icon {
      transition: transform 0.2s;
    }

    .eh-toggle-icon.expanded {
      transform: rotate(90deg);
    }

    .eh-summary {
      margin-bottom: 16px;
      padding: 12px;
      background: #eff6ff;
      border-radius: 8px;
      border-left: 4px solid #2563eb;
    }

    .eh-summary-title {
      font-weight: 700;
      font-size: 13px;
      color: #1e40af;
      margin-bottom: 8px;
    }

    .eh-summary-text {
      font-size: 12px;
      color: #1e40af;
    }
  `;

  document.head.appendChild(style);
  document.body.appendChild(panel);

  document.getElementById('eh-toggle').addEventListener('click', toggleMonitoring);
}

// ===== MONITORING CONTROL =====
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

// ===== MAIN ANALYSIS FUNCTION =====
function runAnalysis() {
  console.log('=== RUNNING ANALYSIS ===');

  try {
    // First, expand all alternative dropdowns to make them visible
    expandAllAlternatives();

    const classData = extractClassData();
    console.log('Extracted class data:', classData);

    if (classData.classes.length === 0) {
      updateContent('<div class="eh-status">❌ No classes found in Plan</div>');
      return;
    }

    // Check for seat availability changes and send notifications
    checkForChanges(classData);

    // Generate all possible plans
    const plans = generatePlans(classData);
    console.log(`Generated ${plans.length} plans`);

    // Display results
    displayResults(classData, plans);

    // Store current data for next comparison
    previousClassData = classData;

  } catch (error) {
    console.error('Analysis error:', error);
    updateContent(`<div class="eh-status">❌ Error: ${error.message}</div>`);
  }
}

function expandAllAlternatives() {
  // Find all elements that might be alternative dropdown buttons
  // Look for elements with text like "3 Alternates for Class"
  const allText = document.body.innerText;
  const altMatches = allText.matchAll(/(\d+)\s+Alternates?\s+for\s+Class\s+\d+/gi);

  let expandedCount = 0;
  for (const match of altMatches) {
    // Find clickable elements near this text
    const xpath = `//text()[contains(., '${match[0]}')]/ancestor::*[1]`;
    const result = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
    const element = result.singleNodeValue;

    if (element && element.onclick) {
      element.click();
      expandedCount++;
    } else if (element) {
      // Try to find a clickable parent or child
      const clickable = element.querySelector('a, button, [onclick]') || element.closest('a, button, [onclick]');
      if (clickable) {
        clickable.click();
        expandedCount++;
      }
    }
  }

  console.log(`Expanded ${expandedCount} alternative dropdowns`);
}

// ===== DATA EXTRACTION =====
function extractClassData() {
  const classes = [];
  const pageText = document.body.innerText;

  // Extract all class entries
  // Pattern: "Class 1: Department\n\nCourse# - Course Name"
  // Course# can be alphanumeric like "20B", "32B", "A", etc.
  const classPattern = /Class\s+(\d+):\s*([^\n]+)\n\n([A-Z0-9]+)\s*-\s*([^\n]+)/g;

  let match;
  let matchCount = 0;
  while ((match = classPattern.exec(pageText)) !== null) {
    matchCount++;
    const classNumber = match[1];
    const department = match[2].trim();
    const courseNumber = match[3].trim();
    const courseName = match[4].trim();
    const fullClassName = `${department} ${courseNumber}`;

    console.log(`Found Class ${classNumber}: ${fullClassName}`);

    // Extract the section for this specific class
    const sectionData = extractClassSection(pageText, classNumber, fullClassName);

    if (sectionData) {
      classes.push({
        number: classNumber,
        name: fullClassName,
        department: department,
        courseNumber: courseNumber,
        courseName: courseName,
        sections: sectionData.sections,
        alternatives: sectionData.alternatives
      });
    } else {
      console.warn(`No section data for Class ${classNumber}`);
    }
  }

  console.log(`Total class pattern matches: ${matchCount}`);
  console.log('Extracted classes:', classes);
  return { classes, timestamp: Date.now() };
}

function extractClassSection(pageText, classNumber, className) {
  // Find the section for this class
  const classStartPattern = new RegExp(`Class\\s+${classNumber}:[\\s\\S]*?(?=Class\\s+\\d+:|$)`, 'i');
  const classSection = pageText.match(classStartPattern);

  if (!classSection) return null;

  const sectionText = classSection[0];

  // Extract main class sections (before alternatives)
  const altSplitPattern = /\d+\s+Alternates?\s+for\s+Class\s+\d+/i;
  const altSplitMatch = sectionText.search(altSplitPattern);

  const mainSectionText = altSplitMatch > 0 ? sectionText.substring(0, altSplitMatch) : sectionText;
  const altSectionText = altSplitMatch > 0 ? sectionText.substring(altSplitMatch) : '';

  // Parse main sections
  const sections = parseSections(mainSectionText);

  // Parse alternatives
  const alternatives = [];

  console.log(`Looking for alternatives in text of length: ${altSectionText.length}`);
  if (altSectionText.length > 0) {
    console.log(`First 200 chars of alt section:`, altSectionText.substring(0, 200));
  }

  const altPattern = /Alternate\s+(\d+):[^\n]*\n\n[^\n]+\n\n([^\n]*\n)*?(?=Alternate\s+\d+:|Class\s+\d+:|$)/gi;

  let altMatch;
  while ((altMatch = altPattern.exec(altSectionText)) !== null) {
    const altNumber = altMatch[1];
    const altText = altMatch[0];
    console.log(`Found Alternative ${altNumber}, text length: ${altText.length}`);
    const altSections = parseSections(altText);

    alternatives.push({
      number: altNumber,
      sections: altSections
    });
  }

  console.log(`Class ${classNumber}: Found ${sections.length} sections, ${alternatives.length} alternatives`);

  return { sections, alternatives };
}

function parseSections(text) {
  const sections = [];

  // Pattern: \tLec 2\t\nOpen\n67 of 160 Left\t\tTR\t3:30pm-4:45pm\t
  // Handle variations:
  // - Times can be "4pm" or "4:45pm" (minutes optional)
  // - There can be a newline before time: \tTR\t\n9am
  // - Status can be "Open", "Closed", "Waitlist", or "Enrolled"
  const sectionRegex = /\t(Lec|Dis|Lab)\s+([^\t\n]+)\t[^\n]*\n(Open|Closed|Waitlist|Enrolled)\n?([^\t]*)\t[^\t]*\t([MTWRF]+)\t\n?(\d+(?::\d+)?[ap]m-\d+(?::\d+)?[ap]m)/gi;

  let sectionMatch;
  let matchCount = 0;
  while ((sectionMatch = sectionRegex.exec(text)) !== null) {
    matchCount++;
    const sectionType = sectionMatch[1]; // Lec, Dis, Lab
    const sectionNum = sectionMatch[2].trim();
    const status = sectionMatch[3];
    const statusDetail = sectionMatch[4].trim();
    const days = sectionMatch[5];
    const time = sectionMatch[6];

    console.log(`  Found ${sectionType} ${sectionNum} - ${days} ${time} (${status})`);

    const seatInfo = parseSeatStatus(status + ' ' + statusDetail);
    const timeSlots = parseTimeSlots(days, time);

    sections.push({
      type: sectionType,
      number: sectionNum,
      status: status + (statusDetail ? ' ' + statusDetail : ''),
      seatInfo: seatInfo,
      timeSlots: timeSlots
    });
  }

  console.log(`parseSections: regex matched ${matchCount} times, found ${sections.length} sections`);
  return sections;
}

function parseSeatStatus(status) {
  // Parse "Open 67 of 160 Left" or "Closed Class Full" or "Waitlist 5 spots"
  const openMatch = status.match(/Open\s+(\d+)\s+of\s+(\d+)/i);
  if (openMatch) {
    return {
      type: 'open',
      available: parseInt(openMatch[1]),
      total: parseInt(openMatch[2])
    };
  }

  const waitlistMatch = status.match(/Waitlist\s+(\d+)/i);
  if (waitlistMatch) {
    return {
      type: 'waitlist',
      waitlistCount: parseInt(waitlistMatch[1])
    };
  }

  if (status.toLowerCase().includes('closed') || status.toLowerCase().includes('full')) {
    return { type: 'closed' };
  }

  if (status.toLowerCase().includes('enrolled')) {
    return { type: 'enrolled' };
  }

  return { type: 'unknown' };
}

function parseTimeSlots(days, time) {
  // Handle cases where a class bundle might have multiple time entries
  // For now, treat as single time slot
  // Format: "TR" and "10:00 AM - 11:50 AM" or "9am-9:50am"

  const timeSlots = [];

  // Parse time range - handle both "3:30pm-4:45pm" and "9am-9:50am" formats
  const timeMatch = time.match(/(\d+(?::\d+)?\s*[AP]M)\s*-\s*(\d+(?::\d+)?\s*[AP]M)/i);
  if (timeMatch) {
    const startTime = parseTime(timeMatch[1]);
    const endTime = parseTime(timeMatch[2]);

    if (startTime && endTime) {
      // Parse days (e.g., "TR" = Tuesday, Thursday; "MWF" = Mon, Wed, Fri)
      const daysList = parseDays(days);

      timeSlots.push({
        days: daysList,
        startTime: startTime,
        endTime: endTime,
        startMinutes: timeToMinutes(startTime),
        endMinutes: timeToMinutes(endTime)
      });
    }
  }

  return timeSlots;
}

function parseDays(daysString) {
  // Convert "TR" to ["Tuesday", "Thursday"], "MWF" to ["Monday", "Wednesday", "Friday"]
  const dayMap = {
    'M': 'Monday',
    'T': 'Tuesday',
    'W': 'Wednesday',
    'R': 'Thursday',
    'F': 'Friday'
  };

  const days = [];
  for (let char of daysString.toUpperCase()) {
    if (dayMap[char]) {
      days.push(dayMap[char]);
    }
  }

  return days;
}

function parseTime(timeStr) {
  // Parse "10:00 AM" or "4pm" to { hour: 10, minute: 0, period: 'AM' }
  // Handle times with or without minutes
  const matchWithMinutes = timeStr.match(/(\d+):(\d+)\s*([AP]M)/i);
  if (matchWithMinutes) {
    return {
      hour: parseInt(matchWithMinutes[1]),
      minute: parseInt(matchWithMinutes[2]),
      period: matchWithMinutes[3].toUpperCase()
    };
  }

  const matchWithoutMinutes = timeStr.match(/(\d+)\s*([AP]M)/i);
  if (matchWithoutMinutes) {
    return {
      hour: parseInt(matchWithoutMinutes[1]),
      minute: 0,
      period: matchWithoutMinutes[2].toUpperCase()
    };
  }

  return null;
}

function timeToMinutes(time) {
  if (!time) return 0;
  let hour = time.hour;
  if (time.period === 'PM' && hour !== 12) hour += 12;
  if (time.period === 'AM' && hour === 12) hour = 0;
  return hour * 60 + time.minute;
}

function extractAlternatives(pageText, classNumber, className) {
  // Look for alternatives listed after this class
  // Pattern: "Alternative 1:", "Alternative 2:", etc.
  const alternatives = [];

  // Find the section for this class
  const classPattern = new RegExp(`Class\\s+${classNumber}:[\\s\\S]*?(?=Class\\s+\\d+:|$)`, 'i');
  const classSection = pageText.match(classPattern);

  if (!classSection) return alternatives;

  const altRegex = /Alternative\s+(\d+):\s*([^\n]+)\s+Status:\s*([^\n]+)\s+Days:\s*([^\n]+)\s+Time:\s*([^\n]+)/g;

  let altMatch;
  while ((altMatch = altRegex.exec(classSection[0])) !== null) {
    const altNumber = altMatch[1];
    const altName = altMatch[2].trim();
    const altStatus = altMatch[3].trim();
    const altDays = altMatch[4].trim();
    const altTime = altMatch[5].trim();

    const seatInfo = parseSeatStatus(altStatus);
    const timeSlots = parseTimeSlots(altDays, altTime);

    alternatives.push({
      number: altNumber,
      name: altName,
      status: altStatus,
      seatInfo: seatInfo,
      timeSlots: timeSlots
    });
  }

  return alternatives;
}

// ===== CONFLICT DETECTION =====
function hasTimeConflict(timeSlot1, timeSlot2) {
  // Check if two time slots conflict
  // Conflict = overlapping days AND overlapping times

  // Check for common days
  const commonDays = timeSlot1.days.filter(day => timeSlot2.days.includes(day));
  if (commonDays.length === 0) {
    return false; // No common days = no conflict
  }

  // Check for time overlap
  // Overlap if: start1 < end2 AND start2 < end1
  // BUT: if end1 == start2 exactly, it's back-to-back (OK)

  const start1 = timeSlot1.startMinutes;
  const end1 = timeSlot1.endMinutes;
  const start2 = timeSlot2.startMinutes;
  const end2 = timeSlot2.endMinutes;

  // Back-to-back is OK
  if (end1 === start2 || end2 === start1) {
    return false;
  }

  // Check for overlap
  if (start1 < end2 && start2 < end1) {
    console.log(`    Overlap on ${commonDays.join(',')}: ${start1}-${end1} vs ${start2}-${end2}`);
    return true; // Conflict!
  }

  return false;
}

function checkPlanConflicts(plan) {
  // Check if a plan (array of class selections) has any conflicts
  const allTimeSlots = [];

  for (const selection of plan) {
    for (const timeSlot of selection.timeSlots) {
      allTimeSlots.push({
        className: selection.name,
        ...timeSlot
      });
    }
  }

  console.log('Checking conflicts for plan with time slots:', allTimeSlots);

  // Check all pairs
  for (let i = 0; i < allTimeSlots.length; i++) {
    for (let j = i + 1; j < allTimeSlots.length; j++) {
      const conflict = hasTimeConflict(allTimeSlots[i], allTimeSlots[j]);
      if (conflict) {
        console.log(`⚠️ CONFLICT DETECTED: ${allTimeSlots[i].className} vs ${allTimeSlots[j].className}`);
        console.log(`  Slot 1: ${allTimeSlots[i].days.join(',')} ${allTimeSlots[i].startMinutes}-${allTimeSlots[i].endMinutes} min`);
        console.log(`  Slot 2: ${allTimeSlots[j].days.join(',')} ${allTimeSlots[j].startMinutes}-${allTimeSlots[j].endMinutes} min`);
        return true; // Has conflict
      }
    }
  }

  console.log('✅ No conflicts found');
  return false; // No conflicts
}

// ===== PLAN GENERATION =====
function generatePlans(classData) {
  const classes = classData.classes;

  if (classes.length === 0) {
    return [];
  }

  const allPlans = [];

  // For each class, create list of options: [primary, alt1, alt2, ...]
  const classOptions = classes.map(cls => {
    // Combine all sections into timeSlots
    const allTimeSlots = [];
    let combinedStatus = '';
    let worstSeatInfo = { type: 'open' };

    for (const section of cls.sections) {
      allTimeSlots.push(...section.timeSlots);
      combinedStatus += (combinedStatus ? ' / ' : '') + section.status;

      // Track worst seat status
      if (section.seatInfo.type === 'closed' || worstSeatInfo.type === 'open') {
        worstSeatInfo = section.seatInfo;
      }
    }

    const options = [{
      classNumber: cls.number,
      name: cls.name,
      status: combinedStatus,
      isEnrolled: combinedStatus.toLowerCase().includes('enrolled'),
      seatInfo: worstSeatInfo,
      timeSlots: allTimeSlots,
      sections: cls.sections,
      isAlternative: false,
      alternativeNumber: null
    }];

    // Add alternatives
    cls.alternatives.forEach(alt => {
      const altTimeSlots = [];
      let altStatus = '';
      let altWorstSeatInfo = { type: 'open' };

      if (alt.sections) {
        for (const section of alt.sections) {
          altTimeSlots.push(...section.timeSlots);
          altStatus += (altStatus ? ' / ' : '') + section.status;

          if (section.seatInfo.type === 'closed' || altWorstSeatInfo.type === 'open') {
            altWorstSeatInfo = section.seatInfo;
          }
        }
      }

      options.push({
        classNumber: cls.number,
        name: alt.name || cls.name,
        status: altStatus,
        isEnrolled: false,
        seatInfo: altWorstSeatInfo,
        timeSlots: altTimeSlots,
        sections: alt.sections || [],
        isAlternative: true,
        alternativeNumber: alt.number
      });
    });

    return options;
  });

  // Generate all combinations
  generateCombinations(classOptions, 0, [], allPlans);

  // Score and sort plans
  const scoredPlans = allPlans.map(plan => ({
    plan: plan,
    hasConflict: checkPlanConflicts(plan),
    score: scorePlan(plan)
  }));

  // Sort by score (higher is better)
  scoredPlans.sort((a, b) => b.score - a.score);

  return scoredPlans.slice(0, MAX_PLANS);
}

function generateCombinations(classOptions, index, current, results) {
  if (index === classOptions.length) {
    console.log(`Generated plan with ${current.length} classes:`, current.map(c => c.name));
    results.push([...current]);
    return;
  }

  const options = classOptions[index];
  console.log(`Class ${index}: ${options.length} options, timeSlots in first option:`, options[0]?.timeSlots?.length);

  // Try each option for current class
  for (const option of options) {
    current.push(option);
    generateCombinations(classOptions, index + 1, current, results);
    current.pop();
  }
}

function scorePlan(plan) {
  let score = 1000; // Base score

  // Check conflicts
  if (checkPlanConflicts(plan)) {
    score -= 10000; // Huge penalty for conflicts
  }

  // Prioritize open classes
  for (const selection of plan) {
    if (selection.seatInfo.type === 'open') {
      score += 100;
    } else if (selection.seatInfo.type === 'waitlist') {
      score += 10;
    } else if (selection.seatInfo.type === 'closed') {
      score -= 50;
    } else if (selection.seatInfo.type === 'enrolled') {
      score += 200; // Prefer keeping enrolled classes
    }
  }

  // Penalize changing enrolled classes
  for (const selection of plan) {
    if (selection.isAlternative) {
      // Check if the original was enrolled
      const originalEnrolled = plan.some(s =>
        s.classNumber === selection.classNumber &&
        s.isEnrolled &&
        !s.isAlternative
      );
      if (originalEnrolled) {
        score -= 500; // Big penalty for changing enrolled class
      }
    }
  }

  return score;
}

// ===== CHANGE DETECTION & NOTIFICATIONS =====
function checkForChanges(currentData) {
  if (!previousClassData) return;

  // Check if any closed class sections opened up
  for (const currentClass of currentData.classes) {
    const prevClass = previousClassData.classes.find(c => c.number === currentClass.number);

    if (!prevClass) continue;

    // Check each section
    for (const currentSection of currentClass.sections) {
      const prevSection = prevClass.sections.find(s => s.number === currentSection.number && s.type === currentSection.type);

      if (prevSection &&
          prevSection.seatInfo &&
          currentSection.seatInfo &&
          prevSection.seatInfo.type === 'closed' &&
          currentSection.seatInfo.type === 'open') {

        sendNotification(
          `${currentClass.name} ${currentSection.type} ${currentSection.number} is now OPEN!`,
          `Class ${currentClass.number} has seats available. Enroll now!`
        );
      }
    }

    // Check alternatives
    for (const currentAlt of currentClass.alternatives) {
      const prevAlt = prevClass.alternatives.find(a => a.number === currentAlt.number);

      if (!prevAlt) continue;

      // Check alternative sections
      for (const currentAltSection of currentAlt.sections || []) {
        const prevAltSection = prevAlt.sections?.find(s => s.number === currentAltSection.number && s.type === currentAltSection.type);

        if (prevAltSection &&
            prevAltSection.seatInfo &&
            currentAltSection.seatInfo &&
            prevAltSection.seatInfo.type === 'closed' &&
            currentAltSection.seatInfo.type === 'open') {

          sendNotification(
            `Alternative ${currentAlt.number} for ${currentClass.name} is now OPEN!`,
            `${currentAltSection.type} ${currentAltSection.number} has seats available!`
          );
        }
      }
    }
  }
}

function sendNotification(title, message) {
  if (Notification.permission === 'granted') {
    new Notification(title, {
      body: message,
      icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y="75" font-size="75">⚡</text></svg>'
    });
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission().then(permission => {
      if (permission === 'granted') {
        new Notification(title, { body: message });
      }
    });
  }
}

// ===== UI DISPLAY =====
function displayResults(classData, plans) {
  let html = '';

  // Summary section
  const planA = plans[0];
  const planAStatus = planA.hasConflict ? '⚠️ Plan A has conflicts' : '✅ Plan A feasible';
  const conflictFreePlans = plans.filter(p => !p.hasConflict);
  const viablePlans = conflictFreePlans.filter(p => p.plan.every(s => s.seatInfo.type === 'open' || s.seatInfo.type === 'enrolled'));

  let summaryText = '';
  if (conflictFreePlans.length === 0) {
    summaryText = '❌ No conflict-free plans available. You may need to drop a class or find more alternatives.';
  } else {
    summaryText = `${viablePlans.length} viable plan(s) with no conflicts and all seats open`;
  }

  html += `
    <div class="eh-summary">
      <div class="eh-summary-title">${planAStatus}</div>
      <div class="eh-summary-text">
        ${summaryText}
      </div>
    </div>
  `;

  // Display plans
  plans.forEach((scoredPlan, index) => {
    const planLetter = String.fromCharCode(65 + index); // A, B, C, ...
    const { plan, hasConflict, score } = scoredPlan;

    // Determine plan type
    let planClass = 'plan-success';
    let statusIcon = '✅';
    let statusText = 'No conflicts';

    if (hasConflict) {
      planClass = 'plan-error';
      statusIcon = '❌';
      statusText = 'Has conflicts';
    } else {
      // Check seat availability
      const closedCount = plan.filter(s => s.seatInfo.type === 'closed').length;
      const waitlistCount = plan.filter(s => s.seatInfo.type === 'waitlist').length;

      if (closedCount > 0) {
        planClass = 'plan-error';
        statusIcon = '🚫';
        statusText = `${closedCount} closed`;
      } else if (waitlistCount > 0) {
        planClass = 'plan-warning';
        statusIcon = '⏳';
        statusText = `${waitlistCount} waitlist`;
      } else {
        statusIcon = '🚀';
        statusText = 'All open - ENROLL NOW!';
      }
    }

    // Find swaps from Plan A
    const swaps = [];
    plan.forEach((selection, i) => {
      if (selection.isAlternative) {
        const original = plans[0].plan[i];
        swaps.push({
          from: original.name,
          to: selection.name,
          status: selection.seatInfo.type
        });
      }
    });

    const isExpanded = !collapsedPlans.has(`plan-${index}`);

    // Build class list for this plan
    let classList = '';
    plan.forEach((selection, i) => {
      const classNum = i + 1;
      classList += `<div style="margin: 4px 0; padding-left: 8px; font-size: 11px;">`;
      classList += `<strong>Class ${classNum}:</strong> ${selection.name}<br>`;

      // Show sections
      selection.sections.forEach(sec => {
        classList += `&nbsp;&nbsp;• ${sec.type} ${sec.number} - ${sec.timeSlots.map(ts =>
          `${ts.days.map(d => d[0]).join('')} ${formatTime(ts.startTime)}-${formatTime(ts.endTime)}`
        ).join(', ')}<br>`;
      });

      classList += `</div>`;
    });

    html += `
      <div class="eh-plan ${planClass}">
        <div class="eh-plan-header" onclick="togglePlan(${index})">
          <div>
            <span class="eh-toggle-icon ${isExpanded ? 'expanded' : ''}">▶</span>
            <strong>Plan ${planLetter}:</strong> ${statusIcon} ${statusText}
          </div>
        </div>
        <div class="eh-plan-body ${isExpanded ? 'expanded' : ''}">
          ${classList}
          ${swaps.length > 0 ? '<div style="margin-top: 8px; padding-top: 8px; border-top: 1px solid #e5e7eb;"><strong>Changes from Plan A:</strong></div>' : ''}
          ${swaps.map(swap => `
            <div class="eh-swap">
              ${swap.from} → ${swap.to} ${swap.status === 'open' ? '✓' : swap.status === 'waitlist' ? '⏳' : '🚫'}
            </div>
          `).join('')}
        </div>
      </div>
    `;
  });

  updateContent(html);
}

function updateContent(html) {
  const content = document.getElementById('eh-content');
  if (content) content.innerHTML = html;
}

function formatTime(time) {
  if (!time) return '';
  return `${time.hour}:${time.minute.toString().padStart(2, '0')}${time.period.toLowerCase()}`;
}

// Make togglePlan available globally
window.togglePlan = function(index) {
  const key = `plan-${index}`;
  if (collapsedPlans.has(key)) {
    collapsedPlans.delete(key);
  } else {
    collapsedPlans.add(key);
  }

  // Re-run display without re-analyzing
  if (previousClassData && monitoring) {
    const classData = previousClassData;
    const plans = generatePlans(classData);
    displayResults(classData, plans);
  }
};
