//import { X, Users } from "lucide-react";
import { X, Users, LogOut, Trash2 } from "lucide-react"; // Thêm LogOut icon
import { useAuthStore } from "../store/useAuthStore";
import { useChatStore } from "../store/useChatStore";

const ChatHeader = () => {
  //const { selectedUser, setSelectedUser } = useChatStore();
  const { selectedUser, setSelectedUser, leaveGroup, clearChat } = useChatStore();
  const { onlineUsers } = useAuthStore();

  // Kiểm tra xem đây có phải là cuộc trò chuyện nhóm không
  const isGroup = !!selectedUser?.members;

  const handleClearChat = () => {
    if (window.confirm("Bạn có chắc chắn muốn xoá TOÀN BỘ tin nhắn trong cuộc trò chuyện này? Không thể hoàn tác!")) {
      clearChat(selectedUser._id);
    }
  };

  const handleLeaveGroup = () => {
    if (window.confirm("Bạn có chắc chắn muốn rời khỏi nhóm này?")) {
      leaveGroup(selectedUser._id);
    }
  };
  
  return (
  <div className="p-2.5 border-b border-base-300">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        {/* Avatar */}
        <div className="avatar">
          <div className="size-10 rounded-full relative">
            {isGroup ? (
              // Hiển thị ảnh nhóm hoặc icon nhóm mặc định
              selectedUser.groupAvatar ? (
                <img src={selectedUser.groupAvatar} alt={selectedUser.name} />
              ) : (
                <div className="bg-primary/10 h-full w-full flex items-center justify-center">
                  <Users className="size-6 text-primary" />
                </div>
              )
            ) : (
              // Hiển thị avatar user cá nhân
              <img src={selectedUser.profilePic || "/avatar.png"} alt={selectedUser.fullName} />
            )}
          </div>
        </div>

        {/* Chat Info */}
        <div>
          <h3 className="font-medium">{isGroup ? selectedUser.name : selectedUser.fullName}</h3>
          <p className="text-sm text-base-content/70">
            {isGroup ? (
              `${selectedUser.members?.length} members`
            ) : (
              // Trạng thái online cho cá nhân
              onlineUsers.includes(selectedUser._id) ? "Online" : "Offline"
            )}
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-4">
        {/* Nút Xoá toàn bộ tin nhắn */}
        <button 
          onClick={handleClearChat}
          className="text-base-content/50 hover:text-error transition-colors"
          title="Xoá lịch sử trò chuyện"
        >
          <Trash2 size={20} />
        </button>

        {/* Nút rời nhóm - Chỉ hiển thị nếu là group */}
        {isGroup && (
          <button 
            onClick={handleLeaveGroup}
            className="btn btn-ghost btn-sm text-error"
            title="Rời nhóm"
          >
            <LogOut size={18} />
          </button>
        )}

        {/* Nút đóng chat */}
        <button onClick={() => setSelectedUser(null)}>
          <X />
        </button>
      </div>
    </div>
  </div>
);
  
};
export default ChatHeader;