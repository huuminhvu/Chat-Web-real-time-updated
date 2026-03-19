import { Server } from "socket.io";
import http from "http";
import express from "express";

const app = express();
const server = http.createServer(app);

// Khởi tạo Socket.io với cấu hình CORS
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:5173"],
  },
});

/**
 * Lấy socketId của một user cụ thể (dùng cho chat 1-1)
 */
export function getReceiverSocketId(userId) {
  return userSocketMap[userId];
}

// Lưu trữ danh sách người dùng online: {userId: socketId}
const userSocketMap = {}; 

io.on("connection", (socket) => {
  const userId = socket.handshake.query.userId;
  
  if (userId) {
    userSocketMap[userId] = socket.id;
    console.log(`User connected: ${userId} (Socket: ${socket.id})`);
  }

  // Thông báo danh sách user đang online cho tất cả mọi người
  io.emit("getOnlineUsers", Object.keys(userSocketMap));

  // --- LOGIC CHO CHAT NHÓM (Dùng Rooms) ---

  // Khi người dùng mở một cửa sổ chat nhóm (Frontend gọi joinGroup)
  socket.on("joinGroup", (groupId) => {
    socket.join(groupId);
    console.log(`User ${userId} joined room: ${groupId}`);
  });

  // Khi người dùng đóng cửa sổ chat nhóm hoặc rời nhóm
  socket.on("leaveGroup", (groupId) => {
    socket.leave(groupId);
    console.log(`User ${userId} left room: ${groupId}`);
  });

  // Xử lý khi ngắt kết nối
  socket.on("disconnect", () => {
    if (userId) {
      console.log(`User disconnected: ${userId}`);
      delete userSocketMap[userId];
    }
    io.emit("getOnlineUsers", Object.keys(userSocketMap));
  });
});

// CỰC KỲ QUAN TRỌNG: Export io để các file Controller có thể import và sử dụng
export { io, app, server };