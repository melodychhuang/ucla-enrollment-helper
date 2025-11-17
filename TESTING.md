# Testing Guide for UCLA Enrollment Helper v3.0

## Auto-Expand Functionality

This extension now includes comprehensive auto-expand functionality that ensures **ALL** class dropdowns are opened automatically, not just the first few.

### Key Features

1. **Automatic Expansion on Load**: All class dropdowns automatically expand 2 seconds after page load
2. **MutationObserver**: Monitors for dynamically added content and expands new dropdowns
3. **Manual Expand Button**: "Expand All" button in the UI to force re-expansion
4. **Retry Logic**: Automatically retries expansion every 3 seconds (up to 3 attempts) to catch any missed dropdowns
5. **Multiple Selector Support**: Uses multiple strategies to find toggle buttons

### How It Works

The extension looks for:
- Elements with IDs starting with `altTog` (primary method)
- Elements with `aria-expanded="false"` attribute
- Buttons with toggle/expand class names
- Various other collapsible elements

### Testing Steps

1. **Reload the UCLA enrollment page** with the extension installed
2. **Check the console** for these log messages:
   ```
   UCLA Enrollment Helper v3.0: Loaded
   Initializing UCLA Enrollment Helper...
   Found X toggle buttons for classes
   Clicking toggle for class 1: altTogXXXXXX
   Clicking toggle for class 2: altTogXXXXXX
   ...
   Expanding X new class panels
   ```

3. **Verify all classes are expanded**:
   - Count the total number of classes on your page
   - Verify that the console shows "Clicking toggle" for EACH class
   - Visually confirm all class panels are expanded
   - Check that all sections (Lec, Dis, Lab, etc.) are visible

4. **Test with different numbers of classes**:
   - 1 class: Should expand immediately
   - 5 classes: Should expand all 5 (as in your example)
   - 10+ classes: Should handle any number of classes

5. **Test the manual expand button**:
   - Manually collapse a few class dropdowns
   - Click the "Expand All" button in the extension panel
   - All dropdowns should re-expand

### Expected Console Output

For each class, you should see:
```
Found Class 1: Statistics 20
Found Lec 2 - TR 3:30pm-4:45pm (Open)
Found Dis 2C - W 4pm-4:50pm (Open)
parseSections: regex matched 2 times, found 2 sections
Class 1: Found 2 sections, 0 alternatives

Found Class 2: Clusters 20B
... (and so on for ALL classes)
```

### Troubleshooting

If some dropdowns don't expand:

1. **Check element IDs**: Open browser DevTools and inspect the toggle buttons
   - Look for elements with IDs starting with `altTog`
   - Verify they match the expected pattern

2. **Check console for errors**: Any JavaScript errors could prevent expansion

3. **Use the manual button**: Click "Expand All" to force expansion

4. **Check timing**: The extension waits 2 seconds on load. If the page loads slowly, it might miss some elements. The retry logic should catch these after 3 more seconds.

### Monitoring Feature

Once expanded, you can:
1. Click "Start Monitor" to begin monitoring for enrollment changes
2. The extension will display all detected classes and sections
3. Sections are color-coded:
   - Green: Open
   - Blue: Enrolled
   - Red: Closed/Waitlist

### Technical Details

- **Expansion delay**: 500ms between each class to avoid overwhelming the page
- **Retry interval**: Every 3 seconds for the first 3 attempts
- **Scroll behavior**: Each expanded panel smoothly scrolls into view
- **Tracking**: Uses a Set to track already-expanded classes and avoid duplicates
