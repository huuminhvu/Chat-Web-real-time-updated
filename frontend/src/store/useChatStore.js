import { create } from "zustand";
import toast from "react-hot-toast";
import { axiosInstance } from "../lib/axios";
import { useAuthStore } from "./useAuthStore";

export const useChatStore = create((set, get) => ({
  messages: [],
  users: [],
  groups: [], // Thêm state lưu danh sách nhóm
  selectedUser: null,
  isUsersLoading: false,
  isMessagesLoading: false,
  isGroupsLoading: false,

  getUsers: async () => {
    set({ isUsersLoading: true });
    try {
      const res = await axiosInstance.get("/messages/users");
      set({ users: res.data });
    } catch (error) {
      toast.error(error.response.data.message);
    } finally {
      set({ isUsersLoading: false });
    }
  },

  // Lấy danh sách nhóm người dùng đã tham gia
  getGroups: async () => {
    set({ isGroupsLoading: true });
  try {
    const res = await axiosInstance.get("/groups");
    set({ groups: res.data });
    
    // TỰ ĐỘNG JOIN SOCKET ROOM CHO TẤT CẢ NHÓM
    const socket = useAuthStore.getState().socket;
    if (socket) {
      res.data.forEach(group => {
        socket.emit("joinGroup", group._id);
      });
    }
    } catch (error) {
      toast.error(error.response?.data?.message || "Lỗi khi tải nhóm");
    } finally {
      set({ isGroupsLoading: false });
    }
  },

  getMessages: async (chatId) => {
    set({ isMessagesLoading: true });
    try {
      // API này giờ đã xử lý cả userId và groupId ở Backend
      const res = await axiosInstance.get(`/messages/${chatId}`);
      set({ messages: res.data });
    } catch (error) {
      toast.error(error.response.data.message);
    } finally {
      set({ isMessagesLoading: false });
    }
  },

/*   sendMessage: async (messageData) => {
    const { selectedUser, messages } = get();
    try {
      // Gửi đến route đã định nghĩa với ID của User hoặc Group
      const res = await axiosInstance.post(`/messages/send/${selectedUser._id}`, messageData);
      set({ messages: [...messages, res.data] });
    } catch (error) {
      toast.error(error.response.data.message);
    }
  }, */

/*     sendMessage: async (messageData) => {
  const { selectedUser, messages, users, groups } = get();
  try {
    const res = await axiosInstance.post(`/messages/send/${selectedUser._id}`, messageData);
    const newMessage = res.data;

    // 1. Cập nhật khung chat
    set({ messages: [...messages, newMessage] });

    // 2. Cập nhật Sidebar cho chính mình (Người gửi)
    if (newMessage.groupId) {
      const updatedGroups = groups.map(g => 
        g._id === newMessage.groupId ? { ...g, lastMessage: newMessage } : g
      ).sort((a, b) => new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt));
      set({ groups: [...updatedGroups] });
    } else {
      const updatedUsers = users.map(u => 
        u._id === selectedUser._id ? { ...u, lastMessage: newMessage } : u
      ).sort((a, b) => new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt));
      set({ users: [...updatedUsers] });
    }
  } catch (error) {
    toast.error(error.response.data.message);
  }
},  */

sendMessage: async (messageData) => {
  const { selectedUser, messages, users, groups } = get();
  try {
    const res = await axiosInstance.post(`/messages/send/${selectedUser._id}`, messageData);
    const newMessage = res.data;

    // 1. Cập nhật khung chat
    set({ messages: [...messages, newMessage] });

    // 2. Cập nhật Sidebar cho chính mình (Người gửi)
    if (newMessage.groupId) {
      const updatedGroups = groups.map(g => 
        // Gán trực tiếp newMessage vào lastMessage
        g._id === newMessage.groupId ? { ...g, lastMessage: newMessage } : g
      );

      // Sắp xếp dựa trên thời gian của tin nhắn mới nhất
      updatedGroups.sort((a, b) => {
        const timeA = a.lastMessage ? new Date(a.lastMessage.createdAt) : new Date(a.createdAt);
        const timeB = b.lastMessage ? new Date(b.lastMessage.createdAt) : new Date(b.createdAt);
        return timeB - timeA;
      });

      set({ groups: [...updatedGroups] });
    } else {
      const updatedUsers = users.map(u => 
        u._id === selectedUser._id ? { ...u, lastMessage: newMessage } : u
      );

      updatedUsers.sort((a, b) => {
        const timeA = a.lastMessage ? new Date(a.lastMessage.createdAt) : new Date(a.createdAt);
        const timeB = b.lastMessage ? new Date(b.lastMessage.createdAt) : new Date(b.createdAt);
        return timeB - timeA;
      });

      set({ users: [...updatedUsers] });
    }
  } catch (error) {
    // Sửa lỗi crash: Kiểm tra error.response tồn tại trước khi truy cập .data
    const errorMsg = error.response?.data?.message || "Lỗi không xác định khi gửi tin nhắn";
    toast.error(errorMsg);
    console.error("Send message error:", error);
  }
},

  // Tạo nhóm mới
  /* createGroup: async (groupData) => {
    try {
      const res = await axiosInstance.post("/groups/create", groupData);
      set({ groups: [...get().groups, res.data] });
      toast.success("Tạo nhóm thành công!");
      return res.data;
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể tạo nhóm");
    }
  }, */

  createGroup: async (groupData) => {
    try {
      const res = await axiosInstance.post("/groups/create", groupData);
      // KHÔNG CẦN set({ groups: [...] }) ở đây nữa vì socket.on("newGroupCreated") sẽ lo việc này cho cả Admin và Thành viên
      toast.success("Tạo nhóm thành công!");
      return res.data;
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể tạo nhóm");
    }
  },

  deleteMessage: async (messageId) => {
    try {
      await axiosInstance.delete(`/messages/delete/${messageId}`);
      // Cập nhật local state ngay lập tức cho người xoá
      set({
        messages: get().messages.filter((m) => m._id !== messageId),
      });
      toast.success("Đã xoá tin nhắn");
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể xoá tin nhắn");
    }
  },

  leaveGroup: async (groupId) => {
    try {
      await axiosInstance.post(`/groups/leave/${groupId}`);
      set({
        groups: get().groups.filter((g) => g._id !== groupId),
        selectedUser: null, // Đóng cửa sổ chat
      });
      toast.success("Đã rời khỏi nhóm");
    } catch (error) {
      toast.error(error.response?.data?.message || "Lỗi khi rời nhóm");
    }
  },

  // HÀM QUAN TRỌNG: Lắng nghe mọi thứ ngay khi App khởi động
/* subscribeToChatUpdates: () => {
  const socket = useAuthStore.getState().socket;
  if (!socket || socket.listeners("newMessage").length > 0) return; // Chặn đăng ký trùng lặp

  // Lắng nghe tạo nhóm
  socket.on("newGroupCreated", (newGroup) => {
    const { groups } = get();
    if (!groups.some((g) => g._id === newGroup._id)) {
      set({ groups: [newGroup, ...groups] });
      socket.emit("joinGroup", newGroup._id);
      if (newGroup.admin !== useAuthStore.getState().authUser._id) {
        toast.success(`Nhóm mới: ${newGroup.name}`);
      }
    }
  });

  // Lắng nghe tin nhắn & Sắp xếp Sidebar
  socket.on("newMessage", (newMessage) => {
    const { selectedUser, users, groups, messages } = get();

    // 1. Cập nhật khung chat
    const isChatRelevant = newMessage.groupId 
      ? newMessage.groupId === selectedUser?._id 
      : newMessage.senderId === selectedUser?._id || newMessage.receiverId === selectedUser?._id;

    if (isChatRelevant) {
      set({ messages: [...messages, newMessage] });
    }

    // 2. Cập nhật Sidebar (Logic chung cho cả User và Group)
    const updateAndSort = (list, idField, targetId) => {
      return list.map(item => 
        item[idField] === targetId ? { ...item, lastMessage: newMessage } : item
      ).sort((a, b) => {
        const timeA = a.lastMessage ? new Date(a.lastMessage.createdAt) : new Date(a.createdAt);
        const timeB = b.lastMessage ? new Date(b.lastMessage.createdAt) : new Date(b.createdAt);
        return timeB - timeA;
      });
    };

    if (newMessage.groupId) {
      set({ groups: updateAndSort(groups, "_id", newMessage.groupId) });
    } else {
      const partnerId = newMessage.senderId === useAuthStore.getState().authUser._id 
        ? newMessage.receiverId : newMessage.senderId;
      set({ users: updateAndSort(users, "_id", partnerId) });
    }
  });
}, */
  
  // useChatStore.js

subscribeToChatUpdates: () => {
  const socket = useAuthStore.getState().socket;
  if (!socket) return;

  // Xóa các listener cũ để tránh bị nhân đôi logic
  socket.off("newGroupCreated");
  socket.off("newMessage");

  // 1. Lắng nghe Nhóm mới
  socket.on("newGroupCreated", (newGroup) => {
    const { groups } = get();
    if (!groups.some((g) => g._id === newGroup._id)) {
      set({ groups: [newGroup, ...groups] });
      socket.emit("joinGroup", newGroup._id);
      if (newGroup.admin !== useAuthStore.getState().authUser._id) {
        toast.success(`Nhóm mới: ${newGroup.name}`);
      }
    }
  });

  // 2. Lắng nghe Tin nhắn mới & Cập nhật Sidebar
  socket.on("newMessage", (newMessage) => {
    const { selectedUser, users, groups, messages } = get();

    // --- Cập nhật tin nhắn trong khung chat đang mở ---
    const isChatRelevant = newMessage.groupId 
      ? newMessage.groupId === selectedUser?._id 
      : newMessage.senderId === selectedUser?._id || newMessage.receiverId === selectedUser?._id;

    if (isChatRelevant) {
      set({ messages: [...messages, newMessage] });
    }

    // --- Cập nhật Sidebar Realtime ---
    if (newMessage.groupId) {
      // Logic cho Nhóm
      const updatedGroups = groups.map((g) => {
        if (g._id === newMessage.groupId) {
          return { ...g, lastMessage: newMessage };
        }
        return g;
      });

      // Sắp xếp: Đưa nhóm có tin nhắn mới nhất lên đầu
      updatedGroups.sort((a, b) => {
        const timeA = a.lastMessage ? new Date(a.lastMessage.createdAt) : new Date(a.createdAt);
        const timeB = b.lastMessage ? new Date(b.lastMessage.createdAt) : new Date(b.createdAt);
        return timeB - timeA;
      });

      set({ groups: [...updatedGroups] }); // Spread để đảm bảo React render lại
    } else {
      // Logic cho Cá nhân
      const authUser = useAuthStore.getState().authUser;
      const partnerId = newMessage.senderId === authUser._id ? newMessage.receiverId : newMessage.senderId;

      const updatedUsers = users.map((u) => {
        if (u._id === partnerId) {
          return { ...u, lastMessage: newMessage };
        }
        return u;
      });

      updatedUsers.sort((a, b) => {
        const timeA = a.lastMessage ? new Date(a.lastMessage.createdAt) : new Date(a.createdAt);
        const timeB = b.lastMessage ? new Date(b.lastMessage.createdAt) : new Date(b.createdAt);
        return timeB - timeA;
      });

      set({ users: [...updatedUsers] }); // Spread để đảm bảo React render lại
    }
  });
},
// Hàm cũ để join room khi mở chat (giữ lại gọn nhẹ hơn)
  subscribeToMessages: () => {
    const { selectedUser } = get();
    if (!selectedUser) return;
    const socket = useAuthStore.getState().socket;
    if (selectedUser.members) socket.emit("joinGroup", selectedUser._id);
  },

  unsubscribeFromMessages: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;
    socket.off("newGroupCreated");
    socket.off("newMessage");
    socket.off("chatCleared");
  },

  // Thêm vào useChatStore.js
clearChat: async (chatId) => {
  try {
    await axiosInstance.delete(`/messages/clear/${chatId}`);
    set({ messages: [] });
    toast.success("Đã xoá toàn bộ tin nhắn");
  } catch (error) {
    toast.error("Không thể xoá cuộc trò chuyện");
  }
},

  /* subscribeToMessages: () => {
    const { selectedUser } = get();
    if (!selectedUser) return;

    const socket = useAuthStore.getState().socket;

    // Nếu đang chọn một nhóm, yêu cầu socket tham gia vào room nhóm đó
    if (selectedUser.members) {
      socket.emit("joinGroup", selectedUser._id);
    }

    socket.on("newMessage", (newMessage) => {
      const { selectedUser } = get();
      if (!selectedUser) return;

      // Logic kiểm tra tin nhắn có thuộc về cuộc hội thoại hiện tại không:
      // 1. Nếu là tin nhắn nhóm: groupId của tin nhắn phải khớp với ID nhóm đang chọn
      // 2. Nếu là tin nhắn cá nhân: senderId của tin nhắn phải khớp với ID người đang chọn
      const isChatRelevant = newMessage.groupId 
        ? newMessage.groupId === selectedUser._id 
        : newMessage.senderId === selectedUser._id;

      if (!isChatRelevant) return;

      set({
        messages: [...get().messages, newMessage],
      });
    });
  },

  unsubscribeFromMessages: () => {
    const { selectedUser } = get();
    const socket = useAuthStore.getState().socket;
    
    if (selectedUser?.members) {
      socket.emit("leaveGroup", selectedUser._id);
    }
    
    socket.off("newMessage");
  }, */

  // Cập nhật selectedUser (Dùng chung cho cả User và Group để đồng bộ giao diện)
  setSelectedUser: (selectedUser) => set({ selectedUser }),
}));