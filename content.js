console.log('🔥 UCLA Enrollment Helper v3.3 - DETECTION & BLOCKING FIX: Loaded 🔥');

const REFRESH_RATE = 1000;
let monitoring = false;
let monitorInterval = null;
let mutationDebounceTimer = null;
let isAnalyzing = false;

setTimeout(init, 2000);

function init() {
  console.log('Initializing UCLA Enrollment Helper...');
  createUI();

  // Monitor for DOM changes to update when dropdowns are opened
  // Use debouncing to prevent too many updates
  const observer = new MutationObserver((mutations) => {
    if (monitoring && !isAnalyzing) {
      // Ignore changes to our own panel
      const relevantChange = mutations.some(mutation => {
        const target = mutation.target;
        return target.id !== 'enrollment-helper-panel' &&
               !target.closest('#enrollment-helper-panel');
      });

      if (relevantChange) {
        // Debounce: wait 500ms after last change before running analysis
        clearTimeout(mutationDebounceTimer);
        mutationDebounceTimer = setTimeout(() => {
          runAnalysis();
        }, 500);
      }
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style', 'class', 'aria-expanded']
  });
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
      <div class="eh-reminder">⚠️ Make sure all alternative dropdowns are opened</div>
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

    .eh-reminder {
      padding: 12px;
      background: #fef3c7;
      border-radius: 8px;
      font-size: 12px;
      color: #92400e;
      text-align: center;
      margin-bottom: 12px;
      font-weight: 600;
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
}

function toggleMonitoring() {
  const btn = document.getElementById('eh-toggle');

  if (monitoring) {
    monitoring = false;
    clearInterval(monitorInterval);
    btn.textContent = 'Start Monitor';
    btn.classList.remove('eh-btn-stop');
    updateContent('<div class="eh-reminder">⚠️ Make sure all alternative dropdowns are opened</div><div class="eh-status">Monitoring stopped</div>');
  } else {
    // Check if all alternative dropdowns are opened before starting
    const allText = document.body.innerText;
    const alternateMatches = allText.match(/(\d+)\s+Alternates?\s+for\s+Class\s+\d+:/gi);

    if (alternateMatches && alternateMatches.length > 0) {
      // Count total expected alternates
      let totalExpectedAlternates = 0;
      alternateMatches.forEach(match => {
        const count = parseInt(match.match(/(\d+)/)[1]);
        totalExpectedAlternates += count;
      });

      // Count how many "Alternate N:" entries are visible (indicating dropdown is open)
      const visibleAlternates = (allText.match(/\bAlternate\s+\d+:/gi) || []).length;

      console.log(`Expected ${totalExpectedAlternates} alternates, found ${visibleAlternates} visible`);

      if (visibleAlternates < totalExpectedAlternates) {
        updateContent(`<div class="eh-reminder">⚠️ Please open ALL alternative dropdowns first!</div><div class="eh-status">❌ Found ${alternateMatches.length} dropdown(s) but only ${visibleAlternates}/${totalExpectedAlternates} alternates are visible. Please click all "Alternates" buttons to expand them before starting the monitor.</div>`);
        return; // Block monitoring from starting
      }
    }

    monitoring = true;
    btn.textContent = 'Stop Monitor';
    btn.classList.add('eh-btn-stop');
    runAnalysis();
    monitorInterval = setInterval(runAnalysis, REFRESH_RATE);
  }
}

function runAnalysis() {
  if (isAnalyzing) {
    console.log('Analysis already in progress, skipping...');
    return;
  }

  isAnalyzing = true;
  console.log('=== RUNNING ANALYSIS ===');

  try {
    const classData = extractClassData();
    console.log('Extracted class data:', classData);
    displayResults(classData);
  } catch (error) {
    console.error('Error during analysis:', error);
    updateContent('<div class="eh-status">❌ Error analyzing classes. Check console for details.</div>');
  } finally {
    isAnalyzing = false;
  }
}

function extractClassData() {
  const classes = [];

  // Get fresh text content each time
  const allText = document.body.innerText;

  // Debug: check if "Alternate" or "Alternates" appears anywhere in the page
  const altCount = (allText.match(/Alternates?/gi) || []).length;
  console.log(`DEBUG: Total page text length: ${allText.length} chars, contains ${altCount} instances of "Alternate(s)"`);

  // If alternatives exist, show a sample
  if (altCount > 0) {
    const altIndex = allText.search(/Alternates?/i);
    const sample = allText.substring(Math.max(0, altIndex - 100), Math.min(allText.length, altIndex + 300));
    console.log('DEBUG: Sample text around "Alternates":', sample);
  }

  // Pattern to match class information
  const classPattern = /Class\s+(\d+):\s+(.+?)(?=Class\s+\d+:|$)/gs;

  let match;
  let classNum = 0;
  while ((match = classPattern.exec(allText)) !== null) {
    classNum++;

    // Extract full class name: look for "SUBJECT NUMBER - Title" pattern
    const classTextLines = match[2].split('\n');
    let className = '';

    // Try to find subject code and number
    for (let i = 0; i < Math.min(3, classTextLines.length); i++) {
      const line = classTextLines[i].trim();
      if (!line) continue;

      // Look for pattern like "STATS 20" or "Statistics 20" or full "STATS 20 - Title"
      if (line.match(/^[A-Z\s]+\d+/i) || line.match(/^\d+\s*-/)) {
        if (className) {
          className += ' ' + line;
        } else {
          className = line;
        }
        // If we found a line with " - " it likely has the full title
        if (line.includes(' - ')) {
          break;
        }
      } else if (className && !className.includes(' - ')) {
        // First line might be subject, second line might be "NUMBER - Title"
        className += ' ' + line;
        break;
      } else if (!className) {
        className = line;
      }
    }

    // Clean up the class name
    className = className.replace(/\s+/g, ' ').trim();
    console.log(`Found Class ${classNum}: ${className}`);

    const classText = match[0];

    // Debug: show a preview of what we captured
    console.log(`Captured text length: ${classText.length} chars, preview: ${classText.substring(0, 150)}...`);

    const sections = parseSections(classText, true);

    console.log(`Class ${classNum}: Found ${sections.length} sections, ${sections.filter(s => s.isAlternative).length} alternatives`);

    classes.push({
      number: classNum,
      name: className,
      sections: sections
    });
  }

  console.log(`Total class pattern matches: ${classes.length}`);
  console.log('Extracted classes:', classes);

  return classes;
}

function parseSections(classText, lookForAlternates = false) {
  const sections = [];

  // More flexible pattern for different section types
  // Matches formats like:
  // "Lec 1 - MW 10:00am-11:50am (Open)"
  // "Dis 1A MW 8:00am-8:50am (Closed)"
  // "Lec 1 Online (Enrolled)"
  const sectionPattern = /(Lec|Dis|Lab|Sem|Tut|Wor|Lecture|Discussion|Laboratory|Seminar|Tutorial|Workshop)\s+(\S+)\s*[-:]?\s*([^(]*?)\s*\(([^)]+)\)/gi;

  let match;
  let matchCount = 0;
  while ((match = sectionPattern.exec(classText)) !== null) {
    matchCount++;
    const [, type, number, timeLocation, status] = match;
    console.log(`Found ${type} ${number} - ${timeLocation.trim()} (${status})`);

    sections.push({
      type: type,
      number: number,
      timeLocation: timeLocation.trim() || 'Time TBD',
      status: status.trim(),
      isAlternative: false
    });
  }

  console.log(`parseSections: regex matched ${matchCount} times, found ${sections.length} sections`);

  // Only look for alternates if requested (to avoid infinite recursion)
  if (lookForAlternates) {
    // Debug: show what text we're searching
    const alternativesLength = classText.match(/Alternates?/gi)?.length || 0;
    console.log(`Looking for alternates in text of length: ${classText.length}, found "${alternativesLength}" instances of "Alternate(s)"`);
    if (alternativesLength > 0) {
      const altIndex = classText.search(/Alternates?/i);
      console.log('Sample text containing Alternates:', classText.substring(Math.max(0, altIndex - 50), altIndex + 200));
    }

    // Also look for alternative section listings
    const alternatives = findAlternativeSections(classText);

    if (alternatives.length > 0) {
      console.log(`Found ${alternatives.length} alternative sections`);
      sections.push(...alternatives);
    }
  }

  return sections;
}

function findAlternativeSections(text) {
  const alternatives = [];

  // Look for individual "Alternate N:" entries (these appear when dropdown is opened)
  // Pattern: "Alternate 1: [Subject]\n[Number] - [Title]\n[Sections...]"
  const altEntryPattern = /Alternate\s+\d+:\s*([^\n]+(?:\n[^\n]+)*?)(?=Alternate\s+\d+:|Class\s+\d+:|$)/gis;

  let match;
  let altCount = 0;
  while ((match = altEntryPattern.exec(text)) !== null) {
    altCount++;
    console.log(`Found alternate entry ${altCount}, parsing...`);
    const altText = match[1];
    console.log(`Alternate text preview: ${altText.substring(0, 200)}`);

    const altSections = parseSections(altText);
    if (altSections.length > 0) {
      altSections.forEach(section => {
        section.isAlternative = true;
      });
      alternatives.push(...altSections);
      console.log(`Added ${altSections.length} sections from this alternate`);
    }
  }

  console.log(`findAlternativeSections: Found ${altCount} alternate entries, extracted ${alternatives.length} sections`);
  return alternatives;
}

function displayResults(classData) {
  let html = '<div class="eh-reminder">⚠️ Make sure all alternative dropdowns are opened</div>';

  if (classData.length === 0) {
    html += '<div class="eh-status">❌ No classes found</div>';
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

        const altLabel = section.isAlternative ? ' (Alt)' : '';

        html += `
          <div class="eh-section-item">
            <span>${section.type} ${section.number}${altLabel} - ${section.timeLocation}</span>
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
