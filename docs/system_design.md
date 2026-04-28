# ChatterLink Project Report

**Built By**: Vansh Tyagi  
**Goal**: Design and implement a production-ready real-time messaging web application.

---

## 1. Architecture Overview
ChatterLink relies on a robust standard web stack with horizontally scalable components. 

- **Frontend**: Lightweight vanilla HTML/JS/CSS app for optimal loading and full UI control. Interacts with the backend via REST API (for auth and historical data) and Socket.io for real-time bi-directional streaming.
- **API Server (Node/Express)**: Stateless backend instances handling JWT auth, REST endpoints, and serving as the Socket.io terminate points.
- **Database (MongoDB)**: Used for persistent storage, strongly optimized by index constraints on queries like `Message.find({ conversationId })` and full-text searches.
- **Cache/Broker (Redis)**: 
  - **Adapter/Pub/Sub**: Handles Socket.io adapter linking, so if User A is on Server 1 and User B is on Server 2, Server 1 publishes the message to Redis, and Server 2 relays it to User B.
  - **Presence/Rate Limiting**: Used as an incredibly fast volatile store with TTL mechanisms to guarantee state limits (e.g., maximum 20 msgs in 60s window).
- **Background Jobs (BullMQ)**: Defers offline notifications from the main request/socket thread, adding robustness in case immediate delivery fails.

## 2. Folder Structure
```text
backend/
├── src/
│   ├── config/          # DB & Redis configs
│   ├── controllers/     # Route business logic (auth, chat)
│   ├── middlewares/     # JWT protection, Redis rate limiter, Error Catchers
│   ├── models/          # Mongoose structured Schemas
│   ├── routes/          # Express route bindings
│   ├── services/        # Token handlers, BullMQ worker configuration
│   ├── sockets/         # Socket.io connection logic, presence, events
│   └── server.js        # Main express bootstraper
├── .env                 # Environment variables
├── package.json         # Dependencies

frontend/
├── js/
│   ├── api.js           # Fetch API wrappers
│   ├── socket.js        # Socket.io class handler wrapper
│   └── app.js           # Core DOM manipulation logic
├── styles/
│   └── main.css         # Minimal dark-mode CSS
└── index.html           # Single Page Application container
```

*(Code generation for Backend, Frontend, DB Schemas, and Redis key design is natively contained in the project files created).*

## 7. Scalability Explanation
- **Stateless HTTP**: The backend purely relies on JWT and Redis-cached sessions, avoiding memory leaks and allowing load balancers (like NGINX/HAProxy) to easily route requests across multiple Node.js replicas.
- **Socket Multi-instance Load Balancing**: Because Socket.io uses Redis `@socket.io/redis-adapter` bridging the namespaces, WebSockets can connect to *any* instance. This removes strict requirements for sticky-sessions across horizontally scaled Node servers. 
- **Sticky Session Fallback**: If using long-polling fallback, a sticky session using IP-hash load balancer routing is still natively recommended by Socket.io, though pure WebSockets do not strictly need it. 
- **Message Broker Offline Fallback**: BullMQ enables guaranteed background processing of intensive tasks (like firing FCM tokens / APNS for mobile pushes) without blocking real-time flow.

## 8. How to Run Locally

### Requirements
- Node.js (v18+)
- MongoDB running locally on port 27017
- Redis running locally on port 6379

### Steps
1. Navigate to `backend` directory.
2. Ensure you have the `.env` setup correctly.
3. Run `npm run start` or `node src/server.js`. The server spins up on `localhost:5000`.
4. The frontend is a static bundle. Open `frontend/index.html` in your browser. Since we are using fetch/cors, you might need a simple live server (like VSCode Live Server).
5. Open two different browser contexts (e.g. Standard and Incognito).
6. Create an account in Window 1. Create an account in Window 2.
7. You currently mock a conversation in the DB directly, or use the provided API routes to seed a `Conversation` document between both Object IDs. Ensure the `Conversation` has the users linked in the `participants` array.

## 9. Deployment Guide
1. **Database**: Use MongoDB Atlas (managed DB).
2. **Redis**: Use Upstash or AWS ElastiCache for managed distributed Redis.
3. **Backend App**: Deploy as a Docker container to AWS Fargate, Google Cloud Run, or Render. 
   - Set env vars: `PORT`, `MONGODB_URI`, `REDIS_HOST`, `JWT_SECRET`.
4. **Frontend**: The `frontend/` directory consists solely of static assets. Serve via AWS S3 + Cloudfront or simply Vercel/Netlify for blazing fast CDN delivery.
5. **Reverse Proxy/WSS**: Ensure the Load Balancer has WebSockets mapping turned on (e.g. `Upgrade: websocket` headers passing correctly).

## 10. Interview Explanation Script
> "To build ChatterLink, we followed a microservice-adjacent monolith approach tailored for Real-Time data velocity. We used Node paired with Express to act as our core HTTP entry point. Because WebSockets require persistent connections, horizontal scaling usually breaks them; our solution was to natively weave Redis in. Redis acts as a Pub/Sub bridge. Whenever a message is fired to a Socket.io node, if the recipient is grouped under another node instance, the Redis bus broadcasts it across the fleet immediately. 
<br><br>
Furthermore, I offloaded heavy processing out of Node's main single-thread event-loop. The rate limiter avoids overloading the database by using a pure Redis Sliding Window TTL counter holding maximum 20 hits/minute. If a user is abruptly disconnected, we delegate push notification logic to a BullMQ worker which guarantees we retry dispatching those events persistently."
