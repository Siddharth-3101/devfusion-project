# AssignHub 📚

**AssignHub** is a role-gated, gamified assignment management web application designed to bridge the gap between instructors and students in a controlled, permission-driven environment.

Unlike typical learning management systems where any registered user can access all content, AssignHub introduces an **Administrator Verification Gateway**—meaning students must register and then wait for an administrator to explicitly approve their profile before they can view courses, attempt assignments, or join discussions.

This application was engineered with a premium, responsive **White & Crimson Red** theme, a sidebar-based layout, Socket.io real-time notifications, and a gamification engine (XP levels, streaks, badges) to drive student engagement.

---

## 🚀 Hackathon Quick-Start (Local Run)

The application has been fully setup and seeded. Follow these simple steps to run both services:

### Prerequisites
- [Node.js](https://nodejs.org/) (v18.0.0 or higher)
- npm (Node Package Manager)

### Step 1: Run the Backend API
1. Navigate to the `backend/` directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the Database Seeder (to seed test accounts, assignments, and chats):
   ```bash
   node seed.js
   ```
4. Start the Node server:
   ```bash
   npm start
   ```
   *The backend will boot up on **http://localhost:5000/**.*

### Step 2: Run the Frontend Client
1. Open a new terminal window and navigate to the `frontend/` directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite React development server:
   ```bash
   npm run dev
   ```
   *The client will boot up on **http://localhost:5173/** (or next available port like 5175).*

---

## 🔑 Hackathon Seed Credentials (Password: `password123`)

Use these pre-populated credentials to test all user flows out of the box:

| Email | User Name | Role | Status | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **`admin@assignhub.com`** | Dr. Elizabeth Vance | Instructor (Admin) | Approved | Create assignments, verify students, grade submissions |
| **`siddharth@gmail.com`** | Siddharth | Student | **Approved** | View assignments, discuss projects, submit solutions (has XP/Badges) |
| **`sankari@gmail.com`** | Sankari | Student | **Approved** | View assignments, discuss projects, submit solutions |
| **`sanjay@gmail.com`** | Sanjay | Student | **Pending** | **Test the verification gateway block** (requires admin approval) |

---

## 🛠️ Tech Stack & Architecture

- **Frontend**: React (Vite-based), Vanilla CSS (custom design variables for white & red layout), React Router, Socket.io-client, Lucide Icons.
- **Backend**: Node.js, Express, Sequelize ORM (supporting MySQL & SQLite), Multer (file upload handling), Socket.io (WebSocket broadcasts).
- **Database**: Dual configuration:
  - By default, it runs on a local SQLite database (`backend/assignhub.sqlite`) for zero-setup execution.
  - To plug in a **MySQL** database, simply create a `backend/.env` file with:
    ```env
    DB_HOST=localhost
    DB_PORT=3306
    DB_USER=root
    DB_PASSWORD=yourpassword
    DB_NAME=assignhub
    ```
- **Local File Uploads**: Saved securely to `backend/uploads/` (assignments / submissions) and statically served.

---

## 🌟 Core Features

1. **Verification Gateway**: Students register, but login is blocked with an alert explaining verification status. Admins verify students in a verification deck.
2. **Assignment Manager**: Instructors upload assignments in PDF, rich-text instructions, or external hyperlinks, setting custom deadlines.
3. **Confetti Rewards Engine**: Submitting solutions triggers a full-page CSS confetti rain overlay displaying earned XP and badges.
4. **XP Levels & Streak Tracking**:
   - `+100 XP` base for submitting, `+50 XP` early submission bonus.
   - Consecutive submissions increment an active login streak 🔥.
   - Level is calculated automatically (`floor(XP / 500) + 1`).
5. **Achievements & Badges**:
   - 🏆 **First Submission**: Completed first task.
   - 🔥 **7-Day Streak**: Streak count of 7.
   - ⚡ **Perfect Attendance**: All tasks submitted on time.
   - ⏰ **Early Bird**: Submitted 3 tasks at least 24 hours before deadlines.
6. **Classroom Chat Channels**:
   - **General Chat**: Live class-wide discussion channel accessible in the sidebar.
   - **Project Chat**: Assignment-specific chat channels triggered from assignment cards.
7. **Instructor Analytics Deck**: Dashboard metrics displaying completion percentage, student leaderboard, and pending registrations.
8. **Real-time Notifications**: Custom WebSockets (Socket.io) and HTML5 Browser Notifications trigger slide-out alert toasts on approvals, uploads, or grading.

---

## 📁 Project Directory Structure

```
assignhub/
├── c:/devfusion/
│   ├── backend/
│   │   ├── config/
│   │   │   └── database.js      # Sequelize connection configuration
│   │   ├── middleware/
│   │   │   └── auth.js          # JWT & Role validation middleware
│   │   ├── models/
│   │   │   ├── User.js          # User details, role, and XP states
│   │   │   ├── Assignment.js    # Assignment task metadata
│   │   │   ├── Submission.js    # Solution attachments and grading fields
│   │   │   ├── Badge.js         # Awarded achievements
│   │   │   ├── Notification.js  # Notifications history log
│   │   │   ├── ChatMessage.js   # Chat messages table
│   │   │   └── index.js         # Relational model associations
│   │   ├── uploads/             # Local file uploads folders
│   │   ├── package.json
│   │   ├── seed.js              # Seeder script
│   │   └── server.js            # Express API, sockets, and gamification
│   ├── frontend/
│   │   ├── src/
│   │   │   ├── assets/
│   │   │   ├── components/
│   │   │   │   └── ChatDrawer.jsx # Slide-out real-time chat drawer
│   │   │   ├── pages/
│   │   │   │   ├── LoginRegister.jsx # Dual register/login view
│   │   │   │   ├── AdminDashboard.jsx # Admin sub-routing panels
│   │   │   │   └── StudentDashboard.jsx # Student sub-routing dashboard
│   │   │   ├── App.jsx          # Router configurations, toasts, and sockets
│   │   │   ├── index.css        # Global CSS variables and keyframes
│   │   │   └── main.jsx
│   │   ├── index.html
│   │   └── package.json
│   └── .gitignore
```

---

## 🧪 Hackathon Verification Steps

To verify the app end-to-end, try this flow:
1. **Approval Gating**: Try logging in as **`sanjay@gmail.com`**. Verify the block. Login as **`admin@assignhub.com`** -> Approvals tab -> click **Approve** on Sanjay. Verify Sanjay can now log in successfully.
2. **Assignment Posting**: Log in as admin -> Assignments -> Publish a new task. Verify that the student session received an instant browser toast notification.
3. **Submitting & XP**: Log in as student **`siddharth@gmail.com`** -> click **Submit** on the new task -> write answer and upload a file. Click Submit. Verify the **raining confetti popup** showing XP rewards and badge updates.
4. **Project Chats**: Click **Discuss** next to *Resonance Cascade Simulation Report* on both the admin and student dashboards. Send messages in both screens and verify they sync **instantly** without page refreshes!
