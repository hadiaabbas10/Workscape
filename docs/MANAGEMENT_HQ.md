# Management Headquarters

The HQ is east of Reception and open to workspace employees. Physical access does not grant management permissions. Administrators and Managers can use its management controls, protected by server guards and resource ownership rules. The executive workstation remains reserved for Nauman’s university demo account. The executive computer opens operations or administration and links to the employee directory. The operations board opens Kanban. The announcement board publishes through the existing announcement service. The executive meeting table opens the Atlas and Orion reservation schedule, where ordinary room permissions still apply.

| Action | Employee | Manager | Administrator |
| --- | --- | --- | --- |
| Enter HQ and use its workstations | No | Yes | Yes |
| Use Nauman’s seated executive workstation | No | No | Only Nauman’s university demo identity |
| Create a task for self or leave it unassigned | Yes | Yes | Yes |
| Assign to a coworker, edit shared task details and review completed work | Own task details only | Yes, within the workspace | Yes, within the workspace |
| Change the status of assigned work | Yes | Yes | Yes |
| View operations analytics and post announcements | Read announcements | Yes | Yes |
| Schedule Atlas and send participant invitations | Yes | Yes | Yes |
| Schedule Orion, configure rooms or change employee roles and account status | No | No | Yes |

## Task flow

`GET /api/tasks/recommendations?skillId=` returns up to ten active employees in the current workspace. A stored skill match ranks ahead of other candidates. Fewer To Do and In Progress tasks rank ahead within that group. Results explain the match and open task count. The person assigning the task makes the final selection.

Creating or changing an assignment writes the task and its notification in one PostgreSQL transaction. After commit the gateway refreshes the workspace Kanban, the employee’s workstation preview and the recipient’s notification inbox. Non-urgent alerts respect existing focus and break rules.

`POST /api/tasks/:id/review` records the reviewer and timestamp for a Done task. A reopened task needs a new review. Assignees can change status but cannot approve their own work using employee permissions.

## University demonstration

Sign in to Workscape Demo as `demo_hadia` for the employee view or `demo_nauman_zafar` for Administrator and Manager capabilities. Abdullah holds the regular Employee role. Employees may enter the HQ but only authorized Managers and Administrators can operate its management services. Nauman is the only demo employee who can use the executive workstation. The separate Manager role remains available in live workspaces. Use the locally configured demo password.

Nauman’s existing account retains its identity and administrator role. Its default avatar has a navy suit, tie and glasses. In Hadia’s session the simulated Head of Workscape uses his private desk, visits departments, reviews completed demo tasks and uses clearly labeled room chat. He never appears in ordinary assistance matching. While a human session is signed in as Nauman, the simulated avatar is suppressed. Sign out from that account to return him to the simulation.

Demo seeding, logins and existing demo sessions are blocked when `NODE_ENV=production`. For other environments, `WORKSCAPE_DEMO_ENABLED=false` also disables demo access. Keep demo seed credentials local and use separate data for deployment.

Run `npm.cmd run migration:run` in `backend` before restarting. The migration adds Manager to the membership constraint, assigns Abdullah’s existing demo membership the role, and adds reviewer fields to tasks.
