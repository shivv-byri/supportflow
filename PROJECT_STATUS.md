# SupportFlow project status

## Project overview

SupportFlow is a customer support and ticket management application. Customers will submit and track tickets, support agents will handle assigned work, and administrators will manage assignments and monitor support activity.

**Current milestone:** Phase 1 foundation. The React client displays API readiness. The Express server validates startup configuration, connects to MongoDB, and exposes separate liveness and readiness endpoints. Ticket workflows, authentication, dashboards, and the design system are planned.

## Approved technology stack

| Area | Approved technologies | Phase 1 use |
| --- | --- | --- |
| Frontend | React, Vite, modern JavaScript, HTML5, CSS3, Tailwind CSS where appropriate, React Router, Axios | React, Vite, JavaScript ES modules, and HTML |
| Backend and data | Node.js, Express, JavaScript ES modules, Mongoose, MongoDB Atlas | Node.js 24, Express, and Mongoose. The live smoke check used local MongoDB. Atlas connectivity is pending. |
| Authentication | JWT, bcrypt, HTTP-only cookies, Express middleware, request validation, role-based access control | Startup configuration validation. User authentication and authorization are planned. |
| Real-time updates | Socket.IO | Planned |
| 3D landing experience | Three.js, React Three Fiber, Drei where appropriate | Planned |
| Testing | Jest, Supertest, Postman | Jest and Supertest cover the API and startup configuration. The README includes manual API checks. |
| Version control and hosting | Git, private GitHub repository, Vercel for the frontend, Render for the API, MongoDB Atlas for data | Private repository setup and deployment are pending. |

The approved visual direction is Immersive Blue Glass, with Sora headings and Inter body text. The design system belongs to Phase 2.

## Current architecture

- **Client.** `client/src/main.jsx` mounts the React app. `client/src/App.jsx` calls the readiness endpoint and renders the result. The Vite development server proxies relative `/api` requests to Express. The client has its own package manifest and production build.
- **API.** `server/src/app.js` assembles the Express app, routes, and error middleware. `server/src/server.js` validates configuration, connects to MongoDB, and starts and stops the HTTP listener. Routes and controllers are separate modules within one Express process.
- **Database.** `server/src/config/database.js` owns the Mongoose connection and probe. Liveness reports whether Express can respond. Readiness requires a connected Mongoose instance and a successful primary ping with a 1,500 ms abort signal.
- **Tests.** Jest and Supertest cover environment validation, liveness, readiness, database unavailability and recovery, and error responses. The test suites use controlled readiness checks and can run without a MongoDB server or Atlas credentials.

The completed Phase 1 verification run passed 21 tests across two suites and built the React client. Both health endpoints responded through Vite against local MongoDB. Startup and verification commands are in [README.md](README.md).

## Directory structure

```text
.
├── .gitignore
├── PROJECT_STATUS.md
├── README.md
├── client/
│   ├── index.html
│   ├── package-lock.json
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       └── main.jsx
└── server/
    ├── .env.example
    ├── package-lock.json
    ├── package.json
    ├── src/
    │   ├── app.js
    │   ├── server.js
    │   ├── config/
    │   │   ├── database.js
    │   │   └── env.js
    │   ├── controllers/
    │   │   └── health.controller.js
    │   ├── middleware/
    │   │   └── errorHandler.js
    │   └── routes/
    │       └── health.routes.js
    └── tests/
        ├── env.test.js
        └── health.test.js
```

Local installations create `client/node_modules/` and `server/node_modules/`. The frontend build creates `client/dist/`. These generated directories are ignored by Git.

## User roles and planned functionality

| Role | Planned functionality |
| --- | --- |
| Customer | Register, sign in, view a profile, create and track personal tickets, read and send ticket-specific messages, and submit feedback after resolution. |
| Support agent | Sign in, view assigned tickets, read ticket history, reply to customers, update status and authorized priority, and resolve tickets. |
| Administrator | Manage users and agents, view all tickets, assign and reassign work, manage status and priority, and review analytics and system activity. |

The API will enforce role and ticket ownership checks. Later milestones also include search, filters, pagination, conversation history, real-time notifications, activity logs, and resolution analytics.

## Private hosting and code reviews

The workspace had no local Git history at the time of this review. GitHub repository creation and the first push require separate approval, and the repository must be private. Use this status document and the README as context for future code reviews. Keep development credentials in local environment configuration and use `server/.env.example` to document the required setting names.
