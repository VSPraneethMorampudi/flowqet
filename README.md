# Flowqet - Ticketing & Task Management System

A modern, Jira-like ticketing and task management application built for small tech teams. Features role-based dashboards, Kanban board, advanced filtering, and real-time ticket tracking.

## Project Overview

Flowqet is a full-featured ticketing system with:
- **4 Role-Based Dashboards**: Admin, Manager, Team Lead, and Member views
- **Kanban Board**: Drag-and-drop ticket management
- **Advanced Filtering**: Search, filter, and sort tickets by multiple criteria
- **Team Management**: View team workload and individual assignments
- **Ticket Details**: Comprehensive ticket view with comments and activity
- **Responsive Design**: Works seamlessly on desktop, tablet, and mobile

## Tech Stack

This project is built with:

- **Vite** - Fast build tool and dev server
- **React 18** - UI library
- **TypeScript** - Type safety
- **Tailwind CSS** - Utility-first styling
- **shadcn/ui** - High-quality component library
- **React Router** - Client-side routing
- **@hello-pangea/dnd** - Drag and drop functionality
- **date-fns** - Date formatting
- **Lucide React** - Icon library

## Features

### Role-Based Dashboards
- **Member Dashboard**: Personal work overview, active tickets, overdue items
- **Team Lead Dashboard**: Team workload, sprint summary, blocked tickets
- **Manager Dashboard**: Cross-team overview, project status, workload distribution
- **Admin Dashboard**: User management, project management, system configuration

### Board View
- Kanban-style columns (Backlog, In Progress, In Review, Blocked, Done)
- Drag-and-drop status updates
- Advanced filtering (project, assignee, priority, search)
- Real-time ticket updates

### Tickets List
- Sortable table view
- Multi-criteria filtering
- Pagination
- Quick ticket creation
- Detailed ticket view

### Team Page
- Team member overview
- Workload statistics
- Individual ticket assignments
- Status breakdown per user

### Settings
- Profile management
- Role switcher (demo mode)
- Notification preferences
- Appearance settings

## Getting Started

### Prerequisites
- Node.js 18+ and npm

### Installation

```sh
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

The app will be available at `http://localhost:8080`

## How can I edit this code?

There are several ways of editing your application.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## Deployment

For detailed deployment instructions, see [DEPLOYMENT.md](./DEPLOYMENT.md).

Quick deployment steps:
1. Build the project: `npm run build`
2. Set up MySQL database and import `database/schema.sql`
3. Upload `dist/` folder contents to your web server
4. Upload `database/` PHP files to your API directory
5. Configure database credentials in `database/config.php`

The project requires:
- Node.js 18+ for building
- MySQL database
- PHP 7.4+ for the API backend
- Web server (Apache/Nginx) with PHP support

## Can I connect a custom domain to my project?

Yes, you can! The process depends on your hosting provider. Check your hosting platform's documentation for instructions on setting up a custom domain.
