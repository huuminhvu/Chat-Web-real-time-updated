import { useEffect, useRef } from "react";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";
import { formatMessageTime } from "../lib/utils";

import ChatHeader from "./ChatHeader";
import MessageInput from "./MessageInput";
import MessageSkeleton from "./skeletons/MessageSkeleton";
import { Trash2 } from "lucide-react";

const ChatContainer = () => {
  const {
    messages,
    getMessages,
    isMessagesLoading,
    selectedUser,
    subscribeToMessages,
    unsubscribeFromMessages,
    deleteMessage, // Thêm hàm deleteMessage từ store
  } = useChatStore();
  
  const { authUser } = useAuthStore();
  const messageEndRef = useRef(null);

  // 1. Lấy tin nhắn và đăng ký lắng nghe socket
  useEffect(() => {
    getMessages(selectedUser._id);
    subscribeToMessages();

    return () => unsubscribeFromMessages();
  }, [selectedUser._id, getMessages, subscribeToMessages, unsubscribeFromMessages]);

  // 2. Tự động cuộn xuống cuối khi có tin nhắn mới
  useEffect(() => {
    if (messageEndRef.current && messages) {
      messageEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  if (isMessagesLoading) {
    return (
      <div className="flex-1 flex flex-col overflow-auto">
        <ChatHeader />
        <MessageSkeleton />
        <MessageInput />
      </div>
    );
  }

  const isGroup = !!selectedUser?.members;

  return (
    <div className="flex-1 flex flex-col overflow-auto">
      <ChatHeader />

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => {
          console.log("--- Kiểm tra ID tin nhắn ---");
  console.log("ID của tôi (authUser):", authUser._id);
  console.log("ID người gửi (senderId):", message.senderId);
  console.log("Khớp nhau không?:", (message.senderId === authUser._id || message.senderId?._id === authUser._id));
          // Kiểm tra xem tin nhắn có phải của chính mình không
          const isMyMessage = message.senderId === authUser._id || message.senderId?._id === authUser._id;
          
          // Lấy thông tin người gửi (dành cho chat nhóm)
          const senderInfo = isMyMessage ? authUser : message.senderId;

          return (
            <div
              key={message._id}
              className={`chat ${isMyMessage ? "chat-end" : "chat-start"}`}
            >
              {/* Avatar người gửi */}
              <div className="chat-image avatar">
                <div className="size-10 rounded-full border">
                  <img
                    src={senderInfo?.profilePic || "/avatar.png"}
                    alt="profile pic"
                  />
                </div>
              </div>
              
              {/* Header tin nhắn (Tên + Thời gian) */}
              <div className="chat-header mb-1 flex flex-col">
                {isGroup && !isMyMessage && (
                  <span className="text-xs font-bold mb-1">{senderInfo?.fullName}</span>
                )}
                <time className="text-xs opacity-50">
                  {formatMessageTime(message.createdAt)}
                </time>
              </div>

              {/* Bong bóng tin nhắn + Nút xoá */}
              <div className="chat-bubble flex flex-col relative group">
                {/* Nút xoá tin nhắn: Chỉ hiện với tin nhắn của mình và khi hover */}
                {isMyMessage && (
    <button
      onClick={() => {
        if (window.confirm("Bạn muốn xoá tin nhắn này?")) {
          deleteMessage(message._id);
        }
      }}
      className="absolute -left-8 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 
      text-base-content/50 hover:text-error transition-all"
    >
      <Trash2 size={16} />
    </button>
  )}

                {/* Nội dung Ảnh */}
                {message.image && (
                  <img
                    src={message.image}
                    alt="Attachment"
                    className="sm:max-w-[200px] rounded-md mb-2"
                  />
                )}
                
                {/* Nội dung Text */}
                {message.text && <p>{message.text}</p>}
              </div>
            </div>
          );
        })}
        {/* Điểm neo để cuộn xuống cuối */}
        <div ref={messageEndRef} />
      </div>

      <MessageInput />
    </div>
  );
};

export default ChatContainer;