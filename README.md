# UCLA Enrollment Helper v3.0

A Chrome extension that generates real-time backup enrollment plans to help you secure all your classes without time conflicts.

## Features

- **Real-time Monitoring**: Refreshes data every 1 second to detect seat availability changes
- **Smart Plan Generation**: Automatically generates backup plans (Plan B, C, D...N) using your alternatives
- **Conflict Detection**: Identifies time conflicts and suggests viable schedules
- **Priority System**: Prioritizes plans with open seats and avoids changing enrolled classes
- **Browser Notifications**: Alerts you when closed classes open up
- **Collapsible UI**: Clean side panel that shows plan details on-demand

## Installation

1. **Download the Extension**
   - Clone or download this repository to your computer

2. **Load in Chrome**
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top-right corner)
   - Click "Load unpacked"
   - Select the `ucla-enrollment-helper` folder

3. **Enable Notifications**
   - When prompted, click "Allow" to enable browser notifications
   - This lets the extension alert you when classes open up

## Usage

1. **Navigate to UCLA Class Planner**
   - Go to https://be.my.ucla.edu/ClassPlanner/ClassPlan.aspx
   - Make sure you have classes in your "Plan" with alternatives added

2. **Start Monitoring**
   - You'll see a panel appear in the top-right corner
   - Click "Start Monitor" to begin analysis
   - The extension will refresh every 1 second

3. **View Backup Plans**
   - **Plan A**: Your current planned schedule
   - **Plan B, C, D...**: Backup plans using alternatives
   - Click on any plan to expand and see what changes

4. **Understand Plan Status**
   - ✅ **Green**: No conflicts, all seats open
   - ⏳ **Yellow**: No conflicts, but some waitlisted
   - ❌ **Red**: Has time conflicts or closed classes
   - 🚀 **"ENROLL NOW!"**: Perfect plan with all open seats

## How It Works

### Data Extraction
The extension scrapes the Class Planner page every second to extract:
- Class names, status, days, and times
- Seat availability (Open, Closed, Waitlist)
- All alternatives you've added for each class
- Whether you're already enrolled in a class

### Conflict Detection
- Checks for overlapping times on the same days
- Back-to-back classes (11:50 AM → 12:00 PM) are OK
- Exact same time = conflict

### Plan Generation
1. Creates all possible combinations using your alternatives
2. Scores each plan based on:
   - No time conflicts (highest priority)
   - All seats open
   - Keeping enrolled classes unchanged
3. Shows top 10 ranked plans

### Notifications
- Desktop notification when a closed class opens up
- Works even when the tab is in the background
- Tracks both primary classes and alternatives

## Plan Priority

Plans are ranked in this order:
1. **No conflicts** + All open seats → 🚀 ENROLL NOW!
2. **No conflicts** + Some waitlisted → ⏳ Backup option
3. **No conflicts** + Some closed → 🚫 Lower priority
4. **Has conflicts** → ❌ Not viable

Enrolled classes are only changed as a last resort.

## Example

If you have:
- **Plan A**: STATS 20 Lec 2 + Dis 2C (conflicts with CLUSTER 20B)

The extension might generate:
- **Plan B**: STATS 20 Lec 2 + Dis 2D (no conflicts, 31 spots open!) 🚀
- **Plan C**: STATS 20 Lec 2 + Dis 2A (no conflicts, but waitlisted) ⏳

## Technical Details

- **Manifest Version**: 3
- **Permissions**: activeTab, scripting, notifications
- **Refresh Rate**: 1000ms (1 second)
- **Max Plans Shown**: 10

## Troubleshooting

**Extension doesn't appear:**
- Make sure you're on https://be.my.ucla.edu/ClassPlanner/ClassPlan.aspx
- Refresh the page after installing the extension

**No classes found:**
- Ensure you have classes in your "Plan" section
- Check that the "Plan" checkbox is selected on the page

**Notifications not working:**
- Check browser notification permissions in Chrome settings
- Click "Allow" when the extension requests permission

## Privacy

- All data processing happens locally in your browser
- No data is sent to external servers
- No enrollment credentials are stored or accessed

## Support

For issues or questions, please check the UCLA Class Planner page structure hasn't changed. This extension relies on specific text patterns to extract class data.
