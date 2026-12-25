import "dotenv/config";
import express from "express";
import http from "http";
import cors from "cors";
import mongoose from "mongoose";
import docsRouter from "./routes/docs.js";
import { attachSocket } from "./sync/socket.js";
import authRouter from "./routes/auth.js";


const app = express();
app.use(cors());
app.use(express.json());
app.use("/api/auth", authRouter);
app.use("/api/docs",docsRouter)

const server = http.createServer(app);
attachSocket(server);

const PORT = process.env.PORT || 3000;
await mongoose.connect(process.env.MONGO_URI);
console.log("MongoDB connected");
server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));