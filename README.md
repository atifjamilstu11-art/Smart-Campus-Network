# Smart Campus Network Fault Detection and Recovery System

## 1. Project Overview

The **Smart Campus Network Fault Detection and Recovery System** is a web-based application designed to simulate, monitor, analyze, and recover network faults in a university campus network.

A university network contains multiple interconnected devices, such as routers, switches, servers, and computers. If a network device or connection fails, communication between different parts of the network can be interrupted.

This project provides a simulated environment where users can design a campus network, generate network faults, identify affected devices, and explore alternative communication paths using routing algorithms.

The main purpose is to demonstrate how network fault detection and recovery can improve network reliability, availability, and performance.

> **Important:** This project uses a simulated network environment. It does not connect to or monitor a real-world university network.

---

## 2. Project Objectives

- Simulate a university campus network.
- Provide a visual representation of network topology.
- Detect simulated network failures.
- Identify affected network devices and connections.
- Calculate alternative routes when a failure occurs.
- Compare different routing algorithms.
- Maintain records of network activities and faults.
- Present network statistics and analytical reports.

---

## 3. Main Features

### 3.1 Dashboard

The dashboard provides an overview of the entire simulated network.

Features include:
- Overall network status.
- Network health indicators.
- Total devices and connections.
- Active and failed devices.
- Recent network faults.
- Recovery statistics.
- Network analytics and visual charts.
- Quick access to important modules.

### 3.2 Network Topology

Displays the university network in a visual topology diagram.

Features include:
- Visual representation of network devices.
- Connections between devices.
- Device status indicators.
- Selection of individual devices.
- Device information and properties.
- Identification of failed devices.
- Network structure visualization.

### 3.3 Network Designer

Allows users to create and manage a simulated university network.

Features include:
- Adding network devices.
- Creating connections between devices.
- Arranging devices on the network canvas.
- Editing device properties.
- Removing devices and connections.
- Saving network designs.
- Undo and redo operations.

### 3.4 Fault Management

Provides functionality to simulate network failures.

Features include:
- Random fault generation.
- Fault notifications and alerts.
- Fault severity information.
- Fault details and affected devices.
- Displaying current network faults.
- Maintaining fault records.

### 3.5 Network Recovery

Helps users explore alternative routes when a network failure occurs.

Features include:
- Identification of affected communication paths.
- Alternative route calculation.
- Dijkstra's shortest-path algorithm.
- Breadth-First Search (BFS).
- Recovery progress visualization.
- Comparison of alternative routes.

### 3.6 Algorithm Comparison

Allows users to compare the routing algorithms used in the system.

Algorithms:
- **Dijkstra's Algorithm:** Finds the shortest available path based on network edge weights.
- **Breadth-First Search (BFS):** Explores the network level by level to find a path with the fewest edges in an unweighted graph.

The comparison helps demonstrate how different algorithms behave in the same simulated network.

### 3.7 Network Analytics

Provides visual information about network performance and activity.

Features include:
- Network health analysis.
- Device availability statistics.
- Fault statistics.
- Recovery statistics.
- Network activity charts.
- Data visualization.
- Report export.

### 3.8 Device Manager

Provides centralized management of network devices.

Features include:
- Adding new devices.
- Viewing device information.
- Editing device details.
- Removing devices.
- Checking device availability and status.

### 3.9 History and Activity Logs

Maintains a record of important system activities.

Recorded activities include:
- Device creation.
- Device deletion.
- Network changes.
- Fault generation.
- Fault recovery.
- Other important system events.

### 3.10 Reports

Provides reporting functionality for reviewing network information.

Features include:
- Network summary reports.
- Fault information.
- Recovery statistics.
- Network analytics.
- PDF report generation.

### 3.11 User Authentication and Settings

Provides account-related and application configuration features.

Features include:
- User login and account access.
- User profile management.
- Application settings.
- Notification preferences.
- User roles and permissions, where configured.
- Security-related settings.

---

## 4. Algorithms Used

### Dijkstra's Shortest Path Algorithm

Dijkstra's algorithm is used to calculate the shortest available route between two network devices based on connection weights.

**Purpose:** Find an alternative shortest path when a network failure makes the original route unavailable.

### Breadth-First Search (BFS)

BFS explores connected network devices level by level.

**Purpose:** Find a path with the minimum number of edges in an unweighted network.

Both algorithms help demonstrate different approaches to network path calculation and recovery.

---

## 5. How the System Works

The general workflow of the application is:

1. **Network Creation:** The user creates or manages a simulated university network.
2. **Network Visualization:** The application displays devices and their connections through the topology.
3. **Fault Generation:** The user generates a simulated network fault.
4. **Fault Detection:** The application identifies the affected device or connection.
5. **Recovery Calculation:** Routing algorithms calculate an available alternative path.
6. **Recovery Display:** The application displays the calculated route and recovery information.
7. **History Update:** The system records relevant events in the activity history.
8. **Analytics:** The dashboard and analytics modules present updated network information.

---

## 6. System Modules

| Module | Main Responsibility |
|---|---|
| Dashboard | Overall network monitoring |
| Network Topology | Visual network representation |
| Network Designer | Network creation and editing |
| Fault Management | Fault simulation and management |
| Network Recovery | Alternative route calculation |
| Algorithm Comparison | Routing algorithm comparison |
| Network Analytics | Statistics and visual analysis |
| Device Manager | Device management |
| History & Logs | Activity records |
| Reports | Network reporting |
| Authentication | User account access |
| Settings | Application configuration |

---

## 7. Technologies Used

The application uses a modern web-development structure.

The exact technology versions and dependencies can be found in `package.json`.

Common project technologies may include:

- **Frontend:** React
- **Programming Language:** TypeScript
- **Build Tool:** Vite
- **Styling:** CSS / Tailwind CSS (depending on project configuration)
- **Algorithms:** Dijkstra's Algorithm and BFS
- **Data Visualization:** Charts and graphical components
- **Development Tools:** Visual Studio Code, Git, and GitHub

---

## 8. Project Scope and Limitations

### Project Scope

The project focuses on:
- Simulated campus network design.
- Network fault simulation.
- Fault identification.
- Alternative path calculation.
- Routing algorithm comparison.
- Network monitoring and analytics.

### Limitations

- The application does not connect to actual network hardware.
- Faults are generated within the simulation.
- Network performance values represent simulated information.
- Recovery demonstrates algorithm-based path calculation rather than physically repairing network equipment.
- Actual integration with routers, switches, and network monitoring protocols is outside the current project scope.

---

## 9. Installation and Setup

To run the project locally:

### Prerequisites

- Node.js
- npm
- Git

### Steps

1. Clone the repository:

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

2. Open the project folder:

```bash
cd YOUR_PROJECT_FOLDER
```

3. Install dependencies:

```bash
npm install
```

4. Start the development server:

```bash
npm run dev
```

5. Open the local URL displayed in the terminal.

### Production Build

To create a production build:

```bash
npm run build
```

The production files are generally generated in the `dist` directory when using Vite.

---

## 10. Future Enhancements

Possible future improvements include:

- Integration with real network monitoring systems.
- Live network device status monitoring.
- Advanced fault prediction.
- More routing algorithms.
- Detailed network performance analysis.
- Automated recovery mechanisms.
- Advanced security monitoring.

These are possible extensions and are not necessarily part of the current implementation.

---

## 11. Conclusion

The Smart Campus Network Fault Detection and Recovery System demonstrates how network topology visualization, fault simulation, routing algorithms, and analytical tools can work together in a single application.

It provides a practical learning environment for understanding network failures, identifying affected paths, and calculating alternative routes through Dijkstra's and BFS algorithms.

The overall goal is to demonstrate the concepts of network reliability, fault management, and recovery through an interactive university campus network simulation.

---

**Project Name:** Smart Campus Network Fault Detection and Recovery System

**Project Type:** Web-Based Network Simulation System

**Primary Focus:** Network Fault Detection, Routing Algorithms, and Recovery

**Environment:** Simulated University Campus Network
