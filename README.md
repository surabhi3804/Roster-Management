# Smart Roster Management System

A full-stack web application that helps operations managers plan, generate, validate and publish monthly employee rosters across multiple brands, processes and operational pods.

The main objective is to ensure that every operating process has sufficient employee coverage while considering employee availability, weekly offs, leaves, public holidays and workload limits.

**Live Application:** https://roster-management-swart.vercel.app/

**Backend API:** https://roster-management-h934.onrender.com

---

## 1. Project Overview

In an operations company, employees may work across multiple brands and processes. Each process can have different working days and minimum staffing requirements. At the same time, employees have weekly offs, planned leaves and workload limits.

Managing these requirements manually can result in:
- Insufficient employee coverage.
- Employees being assigned during approved leave.
- Uneven workload distribution.
- Conflicts between employee availability and operational requirements.
- Difficulty making changes after a roster has been published.

This application automates monthly roster generation and validates the schedule before publication. It also allows managers to review conflicts, choose backup employees and make manual changes when necessary.

## 2. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React.js | Builds the interactive user interface |
| Styling | CSS | Provides page layouts and application styling |
| Backend | Node.js | Runs the server-side application |
| API framework | Express.js | Handles REST API requests and routes |
| Database | MongoDB | Stores employees, brands, processes, assignments and rosters |
| ODM | Mongoose | Defines database models and manages MongoDB operations |
| API communication | REST API | Connects the React frontend with the backend |
| Frontend hosting | Vercel | Deploys the React application |
| Backend hosting | Render | Hosts the Express API |
| Version control | Git and GitHub | Tracks code changes and stores the source code |

### Application Architecture

The application follows a three-layer architecture:

1. **Frontend:** React displays dashboards, employee details, availability, brand information and rosters.
2. **Backend:** Express handles API requests, business logic, roster generation and validation.
3. **Database:** MongoDB stores the application data through Mongoose models.


## 3. Key Features

### Dashboard
- Displays employee, brand, pod and process counts.
- Shows monthly roster status and conflict summaries.
- Displays pending leave requests.

### Employee and Pod Management
- Create, update and delete employee records.
- Assign employees to operational pods.
- Configure preferred weekly-off days.
- Set maximum daily workload.
- Assign pod leads.
- Configure primary and backup process assignments.

### Brand and Process Management
- Create and manage brands and their processes.
- Support process types: `CS`, `ACC`, `RETENTION`, `NDR` and `OTHER`.
- Configure operating calendars:
  - `ALL_DAYS`
  - `HOLIDAYS_OFF`
  - `SUNDAYS_HOLIDAYS_OFF`
- Set minimum staffing requirements.
- Configure weekday-specific staffing requirements.
- Define process workload values.

### Availability and Leave Management
- Record planned leave, comp-off and unavailability.
- Support pending and approved leave statuses.
- Approve or cancel leave requests.
- Add and remove public holidays.
- Review the coverage impact of leave changes.
- Preserve previous manual roster information when approved leave replaces a roster entry.

### Monthly Roster Management
- Generate a roster for a selected month.
- View the roster across the company.
- Filter by pod, brand, process or employee.
- Manually edit daily employee status and process coverage.
- View process-wise daily coverage counts.
- Review employee working-day and weekly-off summaries.
- Identify hard conflicts and preference warnings.
- View suggested backup employees where available.
- Publish a roster only after hard conflicts are resolved.
- Export the displayed roster to CSV.

## 4. Sample Data

The application is seeded with realistic sample data to demonstrate different operational scenarios.

| Entity | Count |
|---|---:|
| Employees | 36 |
| Brands | 25 |
| Processes | 71 |
| Pods | 4 |

### Single-resource and multi-resource brands

The sample data uses an approximately 80/20 distribution:

- **20 brands:** One dedicated primary employee per brand.
- **5 brands:** Two or three employees sharing responsibilities.

Four pod leads also work as floaters and provide backup coverage for processes across their assigned pods and an adjacent pod.

The dataset includes:
- Different process calendars within the same brand.
- Processes operating seven days a week.
- Processes that do not operate on Sundays or public holidays.
- Shared responsibilities between employees.
- A process requiring two employees on Mondays.
- A planned leave scenario that creates a coverage gap.

**Demo scenario:** On 20 January 2027, Brand 01's primary employee and all four floaters are on leave. This demonstrates how the application identifies insufficient coverage and presents the issue to the manager.

## 5. How the Scheduling System Works

The scheduling engine is built using a deterministic greedy algorithm followed by a repair step and an independent validation process.

### Step 1: Read employee and process information

The generator retrieves:
- Employee details.
- Pod assignments.
- Primary and backup process assignments.
- Preferred weekly offs.
- Maximum daily workload.
- Process operating calendars.
- Minimum staffing requirements.
- Approved leaves.
- Public holidays.

### Step 2: Generate daily roster entries

For every employee and date in the selected month, the generator creates a roster entry.

It considers the employee's preferred weekly off, approved leave, public holidays and existing manually locked entries.

### Step 3: Assign primary employees

Employees assigned as primary resources are considered first for their respective processes.

### Step 4: Fill remaining coverage using backups

If a process does not have sufficient primary coverage, the generator considers eligible backup employees.

It checks their availability and remaining workload capacity before assigning them.

### Step 5: Repair weekly-off conflicts

The scheduler attempts to adjust weekly-off placements when doing so helps resolve a coverage conflict.

### Step 6: Validate the generated roster

An independent validator checks whether the roster satisfies the configured constraints.

The same validator is used after manual changes, ensuring that manually edited rosters are checked against the same rules.

### Step 7: Publish

The manager can publish the roster only when hard conflicts have been resolved. Soft preference warnings can remain.

## 6. Data Modelling and Relationships

The application uses MongoDB collections with Mongoose models to represent operational entities and their relationships.

| Model | Responsibility |
|---|---|
| Employee | Stores employee details, pod assignment, preferred weekly off and maximum workload |
| Brand | Represents the client brand |
| Process | Stores process type, operating calendar, minimum staffing and workload |
| Pod | Groups employees into operational teams and stores the pod lead |
| Assignment | Connects employees with processes as primary or backup resources |
| Leave | Stores employee leave, comp-off and unavailability records |
| Holiday | Stores public holiday information |
| Roster | Represents a monthly roster and its publication status |
| RosterEntry | Stores an employee's daily status and assigned process coverage |

### Important Relationships

- A pod contains multiple employees.
- A pod has a designated lead who is also an employee.
- A brand can have multiple processes.
- Employees can be assigned to multiple processes.
- A process can have multiple assigned employees.
- Assignments distinguish between `PRIMARY` and `BACKUP`.
- A roster contains daily roster entries for employees.
- Each roster entry records the employee's status and covered processes.

**Design decision:** Process assignments are stored separately from roster entries. This allows managers to change employee responsibilities without changing the underlying employee or brand records.

## 7. Conflict Detection and Validation

The validator identifies operational problems before the roster is published.

| Validation | Severity |
|---|---|
| Minimum process staffing not met | HARD |
| Employee working during approved leave | HARD |
| Employee exceeding maximum daily workload | HARD |
| Employee assigned to an unassigned process | HARD |
| Seven consecutive working days within the roster period | HARD |
| Employee working on preferred weekly off | SOFT |

### Hard and Soft Conflicts

**Hard conflicts:** These represent violations of operational requirements. The roster cannot be published until they are resolved.

**Soft conflicts:** These represent employee preferences that may need to be adjusted to maintain operational coverage.

For example, if a process must operate on Sunday but an employee prefers Sunday as their weekly off, the system prioritises the required process coverage and reports the preference warning.

### Backup Suggestions

When a process has insufficient staffing, the application searches for employees who:
- Are assigned to the affected process.
- Are available to work that day.
- Have not already exceeded their workload limit.

The manager can select a suggested employee or manually resolve the conflict.

## 8. Design Decisions and Assessment Questions

### 1. How did you model employees, brands, processes, pods and their relationships?

I created separate models for employees, brands, processes and pods.

An employee belongs to a pod, while a brand can contain multiple processes. Employee-to-process relationships are maintained through a separate Assignment model, which identifies whether an employee is a primary or backup resource.

I kept process operating calendars separate from employee schedules because a process may operate every day, while individual employees still need weekly offs.

### 2. How does your system generate a roster and determine whether it satisfies the required constraints?

I implemented a deterministic greedy scheduling algorithm followed by a repair step.

The generator first considers primary employees and then assigns eligible backup employees to cover remaining staffing requirements. It considers availability, approved leave, process calendars and workload limits.

After generation, a separate validator checks the roster. I kept validation independent from generation so that manual changes are also checked against the same rules.

### 3. How did you handle single-resource brands and brands with multiple employees?

For single-resource brands, the dedicated employee is the primary owner. Since that employee cannot cover every required working day, floater employees are configured as backups.

For shared brands, multiple employees can share process responsibilities. Employees can also act as backups for one another.

Minimum staffing requirements allow a process to require more than one employee on particular days.

### 4. What happens when an employee manages all processes for a brand but is unavailable on a required working day?

The employee's approved leave is applied to the roster.

The validator checks the affected processes and reports an understaffing conflict if the required coverage is not available.

The manager receives eligible backup suggestions based on process assignments, availability and remaining workload capacity.

If no employee qualifies, the system reports the unresolved gap and prevents publication until the manager resolves it.

### 5. How does your system handle conflicting requirements or insufficient staffing?

The application separates hard conflicts from soft preference warnings.

Hard conflicts, such as insufficient staffing or an employee working during approved leave, block publication.

Soft conflicts, such as working on a preferred weekly-off day, are reported but do not block publication.

The system does not silently ignore insufficient staffing. It displays the conflict and leaves the final decision with the manager.

### 6. Which parts did you automate, and which did you leave under human control? Why?

**Automated:**
- Monthly roster generation.
- Primary and backup resource assignment.
- Constraint validation.
- Coverage-gap detection.
- Backup employee suggestions.
- Displaying the impact of leave changes.

**Under human control:**
- Approving leave requests.
- Selecting replacement employees.
- Resolving situations where no eligible backup exists.
- Making manual roster adjustments.
- Publishing the final roster.

I chose this approach because client coverage is an operational commitment. The system can recommend and validate decisions, but the manager should remain responsible for approving important changes.

Manual edits are locked to preserve manager decisions during regeneration. The application also asks for confirmation when approved leave would replace a manual roster decision.

### 7. If the company doubled its team and brand count, what would you change?

I would focus on scalability and scheduling efficiency.

- Move roster generation into background jobs so large scheduling tasks do not block API requests.
- Partition generation by pod where dependencies allow.
- Add database indexes to improve roster and assignment queries.
- Virtualise large roster tables to improve frontend performance.
- Introduce a constraint solver such as Google OR-Tools CP-SAT to explore better scheduling solutions.
- Add authentication, role-based permissions and pod-level approvals.

I would retain the independent validator so that any new scheduling algorithm must still satisfy the same operational rules.

### 8. If you had one additional week, what would you improve first?

My first priority would be making weekly-rest validation aware of neighbouring months so that a long working streak cannot go undetected at a month boundary.

After that, I would:
- Rotate weekend offs more fairly.
- Compare alternative roster arrangements.
- Add warnings for excess staffing.
- Introduce pod-lead approval.
- Add automated frontend and integration tests.

## 9. Assumptions and Business Rules

The application follows these assumptions:

- Employees follow a six-day working week.
- The system aims to provide one weekly off in each Monday-to-Sunday week.
- An employee should not work more than six consecutive days.
- Each process consumes a portion of an employee's daily workload.
- An employee can have a maximum daily workload of 1.5.
- Weekly offs are treated as preferences, while required process coverage is a hard operational rule.
- Comp-offs are entered by the manager; the application does not calculate comp-off entitlements.
- Public holidays are non-working days for processes that close on holidays, but normal operating days for processes running all days.
- The application currently models one duty per day and does not manage shift timings.

## 10. Project Structure

```text
roster-app/
│
├── public/
│
├── src/
│   ├── pages/
│   │   ├── Dashboard.js
│   │   ├── Employees.js
│   │   ├── Brands.js
│   │   ├── Pods.js
│   │   ├── Roster.js
│   │   └── Availabilty.js
│   │
│   ├── App.js
│   └── api.js
│
├── server/
│   ├── models.js
│   ├── routes/
│   │   └── api.js
│   ├── scheduler/
│   │   ├── generate.js
│   │   ├── validate.js
│   │   └── test.js
│   ├── seed.js
│   ├── server.js
│   └── run.js
│
├── package.json
└── README.md
```



## 11. Known Limitations

- The generator uses a greedy algorithm. It is predictable and explainable but does not guarantee an optimal roster.
- Weekly-rest validation does not currently check working-day streaks across month boundaries.
- Extra staffing is not currently flagged; the validator primarily identifies insufficient coverage.
- Weekend offs are not automatically rotated fairly.
- Shift timings and overlapping shifts are not modelled.
- The application does not currently include authentication, notifications or a complete approval workflow.
- The application is designed as a manager-facing tool, with no login required for the assessment demo.
- The Render free plan may introduce a delay when the backend wakes after inactivity.

## 12. Future Improvements

- Authentication and role-based access control.
- Pod-level approval workflows.
- Better weekly-off and weekend fairness.
- Cross-month scheduling validation.
- Alternative roster comparison.
- Excess staffing detection.
- Background roster generation.
- Constraint-solver-based optimisation.
- Automated frontend and integration testing.
- Shift-based scheduling.

---



## 16. Author

**Surabhi Tyagi**

Information Technology Student

GitHub: https://github.com/surabhi3804

---

