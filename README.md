# ChatterLink

A real-time chat application built with modern web technologies, designed for seamless communication with instant messaging, live user presence, and scalable socket connections.

ChatterLink supports real-time messaging using Socket.io and Redis adapter integration for improved scalability across multiple server instances.

---

## Features

* Real-time one-to-one messaging
* Instant message delivery with Socket.io
* Redis adapter for scalable WebSocket communication
* User authentication using JWT
* Secure login and registration system
* MongoDB database integration
* Online / Offline user presence
* Message persistence
* Clean backend architecture
* Environment-based configuration using `.env`

---

## Tech Stack

### Backend

* Node.js
* Express.js
* MongoDB
* Mongoose
* Socket.io
* Redis Cloud
* JWT Authentication
* dotenv

### Frontend

* React.js
* Vite
* Tailwind CSS

---

## Project Structure

```text
ChatterLink/
│
├── backend/
│   ├── src/
│   ├── package.json
│   └── .env.example
│
├── frontend/
│   ├── src/
│   ├── package.json
│
├── README.md
└── .gitignore
```

---

## Installation Steps

## 1. Clone the Repository

```bash
git clone https://github.com/yourusername/ChatterLink.git
cd ChatterLink
```

---

## 2. Install Backend Dependencies

```bash
cd backend
npm install
```

---

## 3. Install Frontend Dependencies

```bash
cd ../frontend
npm install
```

---

## 4. Configure Environment Variables

Create a `.env` file inside the `backend` folder using `.env.example`

Example:

```env
PORT=5001
MONGODB_URI=mongodb://127.0.0.1:27017/chatterlink

REDIS_HOST=your-redis-host.redis.cloud
REDIS_PORT=12345
REDIS_PASSWORD=your-redis-password
REDIS_TLS=true

JWT_SECRET=your_jwt_secret_here
JWT_EXPIRES_IN=7d
```

---

## 5. Start MongoDB

Make sure MongoDB is running locally:

```bash
mongod
```

---

## 6. Run Backend Server

```bash
cd backend
npm run dev
```

---

## 7. Run Frontend

```bash
cd frontend
npm run dev
```

---

## Environment Variables

### Backend `.env.example`

```env
PORT=5001
MONGODB_URI=mongodb://127.0.0.1:27017/chatterlink

REDIS_HOST=
REDIS_PORT=12345
REDIS_PASSWORD=
REDIS_TLS=true

JWT_SECRET=
JWT_EXPIRES_IN=7d
```

---

## Future Improvements

* Group chat support
* File sharing
* Typing indicators
* Message seen status
* Voice / Video calling
* Push notifications
* Docker support
* CI/CD deployment
* Production deployment on Render / Railway / AWS

---

## Author

Developed by Vansh Tyagi

---
