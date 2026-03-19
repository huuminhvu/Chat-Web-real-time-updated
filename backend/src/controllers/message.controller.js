import User from "../models/user.model.js";
import Message from "../models/message.model.js";
import Group from "../models/group.model.js"; // Đảm bảo bạn đã tạo model này

import cloudinary from "../lib/cloudinary.js";
import { getReceiverSocketId, io } from "../lib/socket.js";

// Lấy danh sách user cho Sidebar (giữ nguyên hoặc tùy chỉnh để lấy cả Group)
/* export const getUsersForSidebar = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;
    const filteredUsers = await User.find({ _id: { $ne: loggedInUserId } }).select("-password");

    res.status(200).json(filteredUsers);
  } catch (error) {
    console.error("Error in getUsersForSidebar: ", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
}; */

// message.controller.js
export const getUsersForSidebar = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;
    
    // 1. Lấy tất cả user khác
    const users = await User.find({ _id: { $ne: loggedInUserId } }).select("-password").lean();

    // 2. Với mỗi user, tìm tin nhắn cuối cùng giữa họ và mình
    const usersWithLastMsg = await Promise.all(
      users.map(async (user) => {
        const lastMessage = await Message.findOne({
          $or: [
            { senderId: loggedInUserId, receiverId: user._id },
            { senderId: user._id, receiverId: loggedInUserId },
          ],
        }).sort({ createdAt: -1 }); // Lấy cái mới nhất

        return {
          ...user,
          lastMessage: lastMessage ? lastMessage : null,
          // Nếu có tin nhắn thì lấy mốc thời gian tin nhắn, nếu không lấy mốc tạo user
          lastMsgTime: lastMessage ? lastMessage.createdAt : user.createdAt,
        };
      })
    );

    // 3. Sắp xếp: Ai có lastMsgTime mới hơn thì lên đầu
    usersWithLastMsg.sort((a, b) => new Date(b.lastMsgTime) - new Date(a.lastMsgTime));

    res.status(200).json(usersWithLastMsg);
  } catch (error) {
    console.error("Error in getUsersForSidebar: ", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

// Lấy tin nhắn (Xử lý cả 1-1 và Group)
export const getMessages = async (req, res) => {
  try {
    const { id: chatPartnerId } = req.params;
    const myId = req.user._id;

    // Kiểm tra xem ID này là User hay Group
    const isGroup = await Group.exists({ _id: chatPartnerId });

    let messages;
    if (isGroup) {
      // Nếu là group, lấy tất cả tin nhắn và SẮP XẾP THEO THỜI GIAN TĂNG DẦN
      messages = await Message.find({ groupId: chatPartnerId })
        .populate("senderId", "fullName profilePic")
        .sort({ createdAt: 1 }); // Thêm sort ở đây
    } else {
      // Nếu là cá nhân, lấy tin nhắn qua lại và SẮP XẾP THEO THỜI GIAN TĂNG DẦN
      messages = await Message.find({
        $or: [
          { senderId: myId, receiverId: chatPartnerId },
          { senderId: chatPartnerId, receiverId: myId },
        ],
      }).sort({ createdAt: 1 }); // Thêm sort ở đây
    }

    res.status(200).json(messages);
  } catch (error) {
    console.log("Error in getMessages controller: ", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

// Gửi tin nhắn (Xử lý cả 1-1 và Group)
export const sendMessage = async (req, res) => {
  try {
    const { text, image } = req.body;
    const { id: receiverOrGroupId } = req.params;
    const senderId = req.user._id;

    let imageUrl;
    if (image) {
      // Upload base64 image to cloudinary
      const uploadResponse = await cloudinary.uploader.upload(image);
      imageUrl = uploadResponse.secure_url;
    }

    // Kiểm tra xem đích đến là Group hay cá nhân
    const isGroup = await Group.exists({ _id: receiverOrGroupId });

    const newMessageData = {
      senderId,
      text,
      image: imageUrl,
    };

    if (isGroup) {
      newMessageData.groupId = receiverOrGroupId;
    } else {
      newMessageData.receiverId = receiverOrGroupId;
    }

    const newMessage = new Message(newMessageData);
    await newMessage.save();

    // XỬ LÝ REALTIME VỚI SOCKET.IO
    if (isGroup) {
      // Gửi cho tất cả mọi người trong "phòng" group này
      // Room này đã được người dùng tham gia (join) qua socket.on("joinGroup")
      io.to(receiverOrGroupId).emit("newMessage", newMessage);
    } else {
      // Gửi 1-1 như cũ
      const receiverSocketId = getReceiverSocketId(receiverOrGroupId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit("newMessage", newMessage);
      }
    }

    res.status(201).json(newMessage);
  } catch (error) {
    console.log("Error in sendMessage controller: ", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

// Thêm export mới vào file message.controller.js
export const deleteMessage = async (req, res) => {
  try {
    const { id: messageId } = req.params;
    const userId = req.user._id;

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({ message: "Message not found" });
    }

    // Kiểm tra quyền: Chỉ người gửi mới được xoá tin nhắn của chính họ
    if (message.senderId.toString() !== userId.toString()) {
      return res.status(401).json({ message: "Unauthorized to delete this message" });
    }

    // Nếu tin nhắn có ảnh, xoá ảnh trên Cloudinary
    if (message.image) {
      // Lấy public_id từ URL (đoạn sau dấu / cuối cùng và trước dấu chấm định dạng)
      const publicId = message.image.split("/").pop().split(".")[0];
      await cloudinary.uploader.destroy(publicId);
    }

    await Message.findByIdAndDelete(messageId);

    // Gửi thông báo realtime để phía Frontend xoá tin nhắn khỏi danh sách
    const targetId = message.groupId || message.receiverId;
    const isGroup = !!message.groupId;

    if (isGroup) {
      io.to(targetId.toString()).emit("messageDeleted", messageId);
    } else {
      const receiverSocketId = getReceiverSocketId(targetId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit("messageDeleted", messageId);
      }
    }

    res.status(200).json({ message: "Message deleted successfully" });
  } catch (error) {
    console.log("Error in deleteMessage: ", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

// Thêm vào message.controller.js
export const clearChat = async (req, res) => {
  try {
    const { id: chatId } = req.params;
    const myId = req.user._id;

    // Kiểm tra xem ID này là User hay Group
    const isGroup = await Group.exists({ _id: chatId });

    if (isGroup) {
      // Nếu là nhóm, xoá tất cả tin nhắn có groupId này
      await Message.deleteMany({ groupId: chatId });
    } else {
      // Nếu là cá nhân, xoá tin nhắn qua lại giữa 2 người
      await Message.deleteMany({
        $or: [
          { senderId: myId, receiverId: chatId },
          { senderId: chatId, receiverId: myId },
        ],
      });
    }

    // Thông báo realtime để các máy khác cũng xoá sạch màn hình
    io.to(chatId).emit("chatCleared", chatId); 
    // Lưu ý: Với chat 1-1, bạn có thể gửi cho socketId của đối phương nếu cần

    res.status(200).json({ message: "Chat cleared successfully" });
  } catch (error) {
    console.log("Error in clearChat: ", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};