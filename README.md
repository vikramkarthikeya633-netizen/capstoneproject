#  RedBus – Online Bus Booking System

##  Project Overview

RedBus is an online bus booking web application developed as a Capstone Project. It allows users to search for buses, view available seats, select seats, and book bus tickets online.

The project provides a simple and user-friendly interface for managing bus reservations.

##  Project Objectives

- Develop an online bus booking platform.
- Allow users to register and log in securely.
- Search buses based on source and destination.
- Display bus details, timings, and ticket prices.
- Allow users to select available seats.
- Manage bookings and payments.
- Store application data in a database.

##  Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Website structure |
| CSS3 | Website styling |
| JavaScript | Frontend functionality |
| Node.js | Backend development |
| Express.js | REST API development |
| Supabase PostgreSQL | Database |
| Git & GitHub | Version control |

##  Key Features

- User Registration and Login
- User Authentication
- Bus Search
- Bus Details
- Seat Selection
- Ticket Booking
- Booking Management
- Payment Management
- Responsive User Interface

##  Project Structure

```text
RedBus-Capstone-Project/
│
├── public/
│   ├── index.html
│   ├── css/
│   ├── js/
│   └── images/
│
├── server.js
├── db.js
├── package.json
├── package-lock.json
├── .gitignore
└── README.md
```

*Note: The actual folder structure may vary depending on the files in the repository.*

##  Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/vikramkarthikeya633-netizen/capstoneproject.git
```

### 2. Open the Project Folder

```bash
cd capstoneproject
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the project folder and configure your Supabase database connection.

Do not upload your `.env` file to GitHub.

### 5. Start the Backend Server

```bash
node server.js
```

Open the application using the configured local frontend URL.

##  Database

The application uses Supabase PostgreSQL to store application data.

Main database tables include:

- Users
- Buses
- Bookings
- Payments

##  Security

- Environment variables are used for sensitive configuration.
- Password authentication is implemented.
- Database credentials should never be shared publicly.

##  Developer

**Name:** N. Vikram Karthikeya

**Project:** RedBus – Online Bus Booking System

**Project Type:** Capstone Project

**GitHub:** https://github.com/vikramkarthikeya633-netizen

##  Future Enhancements

- Online payment gateway integration
- Email ticket confirmation
- Live bus tracking
- PDF ticket generation
- Admin dashboard
- Improved mobile responsiveness

##  License

This project is developed for academic and educational purposes.
# capstoneproject
