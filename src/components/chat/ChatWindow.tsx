import { useState, useEffect, useRef } from "react";
import { useApp } from "@/context/AppContext";
import { apiService } from "@/lib/api";
import { API_BASE_URL } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, Paperclip, Download, X, Search, Users, Plus, ArrowLeft, Menu, Bell } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { Conversation, Message, User } from "@/types";
import { toast } from "sonner";
import { EmojiPicker } from "./EmojiPicker";
import { GifPicker } from "./GifPicker";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

interface ChatWindowProps {
  isOpen: boolean;
  onClose: () => void;
  conversations: Conversation[];
  onConversationsUpdate: () => void;
}

export function ChatWindow({ isOpen, onClose, conversations, onConversationsUpdate }: ChatWindowProps) {
  const { users, currentUserId } = useApp();
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<any | null>(null);
  const [groups, setGroups] = useState<any[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDescription, setNewGroupDescription] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [userStatuses, setUserStatuses] = useState<Record<string, any>>({});
  const [showConversationList, setShowConversationList] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [showNotifications, setShowNotifications] = useState(true);
  const [notifications, setNotifications] = useState<Array<{id: string; name: string; count: number; lastMessage?: string}>>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check if mobile on mount and window resize
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    loadGroups();
    loadUserStatuses();
    // Set current user as online
    updateCurrentUserStatus('online');
    
    // Heartbeat to keep status online
    const heartbeatInterval = setInterval(() => {
      updateCurrentUserStatus('online');
    }, 30000); // Every 30 seconds
    
    // Set offline when component unmounts or window closes
    const handleBeforeUnload = () => {
      updateCurrentUserStatus('offline');
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    
    return () => {
      clearInterval(heartbeatInterval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      updateCurrentUserStatus('offline');
    };
  }, []);

  const loadUnreadNotifications = () => {
    // Get conversations with unread messages
    const unreadConversations = conversations.filter(conv => conv.unreadCount > 0);
    
    const notificationList = unreadConversations.map(conv => ({
      id: conv.id,
      name: conv.name,
      count: conv.unreadCount,
      lastMessage: conv.lastMessage
    }));
    
    setNotifications(notificationList);
    
    // Auto-hide notifications after 5 seconds
    if (notificationList.length > 0) {
      setTimeout(() => {
        setShowNotifications(false);
      }, 5000);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadUnreadNotifications();
      setShowNotifications(true);
    }
  }, [isOpen, conversations]);

  const loadUserStatuses = async () => {
    try {
      // Load statuses for all users in conversations
      const userIds = [...new Set([
        ...conversations.map(c => c.id),
        ...users.map(u => u.id)
      ])];
      
      const statusPromises = userIds.map(userId => 
        apiService.getUserStatus(userId).catch(() => null)
      );
      const statuses = await Promise.all(statusPromises);
      
      const statusMap: Record<string, any> = {};
      statuses.forEach((status, index) => {
        if (status) {
          statusMap[userIds[index]] = status;
        }
      });
      setUserStatuses(statusMap);
    } catch (error) {
      console.error("Error loading user statuses:", error);
    }
  };

  const updateCurrentUserStatus = async (status: 'online' | 'offline' | 'away' | 'out_of_office') => {
    try {
      await apiService.updateUserStatus(status);
    } catch (error) {
      console.error("Error updating status:", error);
    }
  };

  useEffect(() => {
    if (selectedUser) {
      loadMessages(selectedUser.id);
      // Poll for new messages every 3 seconds
      const interval = setInterval(() => {
        loadMessages(selectedUser.id, true);
      }, 3000);
      return () => clearInterval(interval);
    } else if (selectedGroup) {
      loadGroupMessages(selectedGroup.id);
      // Poll for new messages every 3 seconds
      const interval = setInterval(() => {
        loadGroupMessages(selectedGroup.id, true);
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [selectedUser, selectedGroup]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const loadGroups = async () => {
    try {
      const data = await apiService.getGroups();
      setGroups(data);
    } catch (error: any) {
      console.error("Error loading groups:", error);
    }
  };

  const loadMessages = async (userId: string, silent = false) => {
    try {
      if (!silent) setLoading(true);
      const data = await apiService.getMessages(userId);
      setMessages(data.reverse());
      if (!silent) {
        onConversationsUpdate();
        // Remove notification for this user when messages are loaded
        setNotifications(prev => prev.filter(n => n.id !== userId));
      }
    } catch (error: any) {
      console.error("Error loading messages:", error);
      if (!silent) {
        toast.error("Failed to load messages");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const loadGroupMessages = async (groupId: string, silent = false) => {
    try {
      if (!silent) setLoading(true);
      const data = await apiService.getMessages(undefined, groupId);
      setMessages(data.reverse());
      if (!silent) {
        loadGroups();
      }
    } catch (error: any) {
      console.error("Error loading group messages:", error);
      if (!silent) {
        toast.error("Failed to load messages");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const handleSelectUser = (user: User) => {
    setSelectedUser(user);
    setSelectedGroup(null);
    setMessages([]);
  };

  const handleSelectGroup = (group: any) => {
    setSelectedGroup(group);
    setSelectedUser(null);
    setMessages([]);
    if (isMobile) {
      setShowConversationList(false);
    }
  };

  const handleCreateGroup = async () => {
    if (!newGroupName.trim() || selectedMembers.length === 0) {
      toast.error("Please enter group name and select at least one member");
      return;
    }

    try {
      const group = await apiService.createGroup(newGroupName, newGroupDescription, selectedMembers);
      setShowCreateGroup(false);
      setNewGroupName("");
      setNewGroupDescription("");
      setSelectedMembers([]);
      await loadGroups();
      await loadUserStatuses();
      handleSelectGroup(group);
      toast.success("Group created successfully");
    } catch (error: any) {
      console.error("Error creating group:", error);
      toast.error("Failed to create group");
    }
  };

  const handleSendMessage = async (messageType: 'text' | 'emoji' | 'gif' = 'text') => {
    const content = messageText.trim();
    if ((!content && !uploading) || (!selectedUser && !selectedGroup) || sending) return;

    try {
      setSending(true);
      if (selectedUser) {
        await apiService.sendMessage(selectedUser.id, undefined, content, messageType);
      } else if (selectedGroup) {
        await apiService.sendMessage(undefined, selectedGroup.id, content, messageType);
      }
      setMessageText("");
      if (selectedUser) {
        await loadMessages(selectedUser.id, true);
        onConversationsUpdate();
      } else if (selectedGroup) {
        await loadGroupMessages(selectedGroup.id, true);
      }
    } catch (error: any) {
      console.error("Error sending message:", error);
      toast.error("Failed to send message");
    } finally {
      setSending(false);
    }
  };

  const handleEmojiSelect = (emoji: string) => {
    setMessageText((prev) => prev + emoji);
  };

  const handleGifSelect = async (gifUrl: string) => {
    if (!selectedUser && !selectedGroup) return;
    
    try {
      setSending(true);
      if (selectedUser) {
        await apiService.sendMessage(selectedUser.id, undefined, gifUrl, 'gif');
      } else if (selectedGroup) {
        await apiService.sendMessage(undefined, selectedGroup.id, gifUrl, 'gif');
      }
      if (selectedUser) {
        await loadMessages(selectedUser.id, true);
        onConversationsUpdate();
      } else if (selectedGroup) {
        await loadGroupMessages(selectedGroup.id, true);
      }
    } catch (error: any) {
      console.error("Error sending GIF:", error);
      toast.error("Failed to send GIF");
    } finally {
      setSending(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || (!selectedUser && !selectedGroup)) return;

    try {
      setUploading(true);
      const uploadResult = await apiService.uploadChatFile(file);
      
      if (selectedUser) {
        await apiService.sendMessage(
          selectedUser.id,
          undefined,
          `📎 ${file.name}`,
          'file',
          uploadResult.filePath,
          uploadResult.fileName,
          uploadResult.fileSize,
          uploadResult.mimeType
        );
        await loadMessages(selectedUser.id, true);
        onConversationsUpdate();
      } else if (selectedGroup) {
        await apiService.sendMessage(
          undefined,
          selectedGroup.id,
          `📎 ${file.name}`,
          'file',
          uploadResult.filePath,
          uploadResult.fileName,
          uploadResult.fileSize,
          uploadResult.mimeType
        );
        await loadGroupMessages(selectedGroup.id, true);
      }
      
      toast.success("File sent successfully");
    } catch (error: any) {
      console.error("Error uploading file:", error);
      toast.error("Failed to upload file");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const currentUser = users.find((u) => u.id === currentUserId);
  const filteredConversations = conversations.filter((conv) =>
    conv.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conv.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const otherUsers = users.filter(
    (u) => u.id !== currentUserId && 
    !conversations.find((c) => c.id === u.id) &&
    (u.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
     u.email?.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  if (!isOpen) return null;

  // On mobile, show either conversation list OR chat, not both
  const showListOnMobile = isMobile && showConversationList && !selectedUser && !selectedGroup;
  const showChatOnMobile = isMobile && (selectedUser || selectedGroup);

  return (
    <div className="fixed inset-0 z-[9998] flex items-end justify-end pointer-events-none">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 pointer-events-auto"
        onClick={onClose}
      />
      
      {/* Chat Window */}
      <div className="relative w-screen h-screen md:w-full md:max-w-4xl md:h-[85vh] md:max-h-[800px] bg-background md:rounded-t-lg md:rounded-lg shadow-2xl flex flex-col pointer-events-auto md:m-2 md:m-4 overflow-hidden">
        {/* Unread Notifications - Top Right */}
        {isOpen && showNotifications && notifications.length > 0 && (
          <div className="absolute top-16 right-4 z-[10001] max-w-sm space-y-2 pointer-events-auto">
            {notifications.map((notif) => (
              <div
                key={notif.id}
                className="bg-primary text-primary-foreground rounded-lg shadow-lg p-3 animate-in slide-in-from-right-5 fade-in-0 cursor-pointer hover:opacity-90 transition-opacity"
                onClick={() => {
                  const user = users.find(u => u.id === notif.id);
                  if (user) {
                    handleSelectUser(user);
                    setShowNotifications(false);
                  }
                }}
              >
                <div className="flex items-start gap-2">
                  <Bell className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-sm truncate">{notif.name}</p>
                      <Badge variant="secondary" className="h-5 min-w-5 text-xs flex-shrink-0">
                        {notif.count}
                      </Badge>
                    </div>
                    {notif.lastMessage && (
                      <p className="text-xs opacity-90 truncate mt-1">{notif.lastMessage}</p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 flex-shrink-0 text-primary-foreground hover:bg-primary-foreground/20"
                    onClick={(e) => {
                      e.stopPropagation();
                      setNotifications(notifications.filter(n => n.id !== notif.id));
                    }}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
        
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 md:p-4 border-b bg-muted/50 flex-shrink-0 relative z-20 gap-2">
          <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-0">
            {/* Mobile: Back button */}
            {isMobile && (selectedUser || selectedGroup) ? (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setSelectedUser(null);
                  setSelectedGroup(null);
                  setShowConversationList(true);
                }}
                className="h-10 w-10 md:h-8 md:w-8 flex-shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            ) : null}
            <div className="w-2 h-2 md:w-3 md:h-3 rounded-full bg-green-500 flex-shrink-0"></div>
            <h2 className="font-semibold text-sm md:text-lg truncate">Flowqet Connect</h2>
            <span className="hidden md:inline text-sm text-muted-foreground">• We'll reply as soon as we can</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-10 w-10 md:h-8 md:w-8 flex-shrink-0"
          >
            <X className="h-5 w-5 md:h-4 md:w-4" />
          </Button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Conversations List */}
          <div className={`${isMobile && !showListOnMobile ? 'hidden' : 'flex'} w-full md:w-80 border-r bg-muted/30 flex-col absolute md:relative top-16 md:top-auto left-0 md:left-auto right-0 md:right-auto bottom-0 md:bottom-auto z-10 md:z-auto bg-background md:bg-muted/30`}>
            <div className="p-2 md:p-3 border-b space-y-2 flex-shrink-0">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search conversations..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8"
                />
              </div>
              <Dialog open={showCreateGroup} onOpenChange={setShowCreateGroup}>
                <DialogTrigger asChild>
                  <Button variant="outline" className="w-full text-xs md:text-sm" size="sm">
                    <Plus className="h-4 w-4 mr-2" />
                    New Group
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[500px] z-[10000]">
                  <DialogHeader>
                    <DialogTitle>Create New Group</DialogTitle>
                    <DialogDescription>
                      Create a group chat with multiple team members
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="group-name">Group Name</Label>
                      <Input
                        id="group-name"
                        placeholder="Enter group name"
                        value={newGroupName}
                        onChange={(e) => setNewGroupName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="group-description">Description (Optional)</Label>
                      <Textarea
                        id="group-description"
                        placeholder="Enter group description"
                        value={newGroupDescription}
                        onChange={(e) => setNewGroupDescription(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Select Members</Label>
                      <ScrollArea className="h-48 border rounded-md p-2">
                        {users
                          .filter((u) => u.id !== currentUserId)
                          .map((user) => (
                            <div key={user.id} className="flex items-center space-x-2 py-2">
                              <Checkbox
                                id={`member-${user.id}`}
                                checked={selectedMembers.includes(user.id)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setSelectedMembers([...selectedMembers, user.id]);
                                  } else {
                                    setSelectedMembers(selectedMembers.filter((id) => id !== user.id));
                                  }
                                }}
                              />
                              <label
                                htmlFor={`member-${user.id}`}
                                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 flex items-center gap-2 cursor-pointer"
                              >
                                <Avatar className="h-6 w-6">
                                  <AvatarImage src={user.avatarUrl} />
                                  <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
                                </Avatar>
                                <span>{user.name}</span>
                              </label>
                            </div>
                          ))}
                      </ScrollArea>
                    </div>
                    <Button onClick={handleCreateGroup} className="w-full" disabled={!newGroupName.trim() || selectedMembers.length === 0}>
                      Create Group
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            <ScrollArea className="flex-1">
              {filteredConversations.length === 0 && otherUsers.length === 0 && groups.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground text-sm">
                  {searchQuery ? "No results found" : "No conversations yet"}
                </div>
              ) : (
                <div className="divide-y">
                  {/* Groups */}
                  {groups
                    .filter((g) => 
                      !searchQuery || 
                      g.name?.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .map((group) => (
                      <button
                        key={group.id}
                        onClick={() => {
                          handleSelectGroup(group);
                          if (isMobile) {
                            setShowConversationList(false);
                          }
                        }}
                        className={`w-full p-2 md:p-3 text-left hover:bg-muted active:bg-muted transition-colors ${
                          selectedGroup?.id === group.id ? "bg-muted" : ""
                        }`}
                      >
                        <div className="flex items-center gap-2 md:gap-3">
                          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <Users className="h-4 w-4 md:h-5 md:w-5 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <p className="font-medium text-xs md:text-sm truncate">{group.name}</p>
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                              {group.memberCount || 0} members
                            </p>
                          </div>
                        </div>
                      </button>
                    ))}
                  
                  {/* Individual Conversations */}
                  {filteredConversations.map((conv) => {
                    const user = users.find((u) => u.id === conv.id);
                    if (!user) return null;
                    
                    return (
                      <button
                        key={conv.id}
                        onClick={() => {
                          handleSelectUser(user);
                          if (isMobile) {
                            setShowConversationList(false);
                          }
                        }}
                        className={`w-full p-2 md:p-3 text-left hover:bg-muted active:bg-muted transition-colors ${
                          selectedUser?.id === user.id ? "bg-muted" : ""
                        }`}
                      >
                        <div className="flex items-center gap-2 md:gap-3">
                          <Avatar className="h-10 w-10 flex-shrink-0">
                            <AvatarImage src={user.avatarUrl} />
                            <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-medium text-xs md:text-sm truncate">{user.name}</p>
                              {conv.unreadCount > 0 && (
                                <Badge variant="default" className="ml-2 h-5 min-w-5 text-xs">
                                  {conv.unreadCount}
                                </Badge>
                              )}
                            </div>
                            {conv.lastMessage && (
                              <p className="text-xs text-muted-foreground truncate mt-1">
                                {conv.lastMessage}
                              </p>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  
                  {/* Other users for new conversations */}
                  {otherUsers.map((user) => (
                    <button
                      key={user.id}
                      onClick={() => {
                        handleSelectUser(user);
                        if (isMobile) {
                          setShowConversationList(false);
                        }
                      }}
                      className={`w-full p-3 md:p-3 text-left hover:bg-muted active:bg-muted transition-colors ${
                        selectedUser?.id === user.id ? "bg-muted" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={user.avatarUrl} />
                          <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-xs md:text-sm truncate">{user.name}</p>
                          <p className="text-xs text-muted-foreground truncate hidden sm:block">{user.email}</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </div>

          {/* Chat Area */}
          <div className={`${isMobile && !showChatOnMobile ? 'hidden' : 'flex'} flex-1 flex-col absolute md:relative inset-0 md:inset-auto z-10 md:z-auto bg-background`}>
            {selectedUser || selectedGroup ? (
              <>
                {/* Chat Header */}
                <div className="p-2 md:p-4 border-b flex items-center gap-2 md:gap-3 flex-shrink-0">
                  {selectedUser ? (
                    <>
                      <div className="relative">
                        <Avatar>
                          <AvatarImage src={selectedUser.avatarUrl} />
                          <AvatarFallback>{getInitials(selectedUser.name)}</AvatarFallback>
                        </Avatar>
                        {userStatuses[selectedUser.id] && (
                          <div className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-background ${
                            userStatuses[selectedUser.id].status === 'online' ? 'bg-green-500' :
                            userStatuses[selectedUser.id].status === 'away' ? 'bg-yellow-500' :
                            userStatuses[selectedUser.id].status === 'out_of_office' ? 'bg-orange-500' :
                            'bg-gray-400'
                          }`} />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-sm md:text-base truncate">{selectedUser.name}</p>
                          {userStatuses[selectedUser.id] && (
                            <span className="text-xs text-muted-foreground">
                              {userStatuses[selectedUser.id].status === 'online' ? '● Online' :
                               userStatuses[selectedUser.id].status === 'away' ? '● Away' :
                               userStatuses[selectedUser.id].status === 'out_of_office' ? '● Out of Office' :
                               '● Offline'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs md:text-sm text-muted-foreground truncate">{selectedUser.email}</p>
                      </div>
                    </>
                  ) : selectedGroup ? (
                    <>
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <Users className="h-4 w-4 md:h-5 md:w-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm md:text-base truncate">{selectedGroup.name}</p>
                        <p className="text-xs md:text-sm text-muted-foreground">
                          {selectedGroup.memberCount || 0} members
                        </p>
                      </div>
                    </>
                  ) : null}
                </div>

                {/* Messages */}
                <ScrollArea className="flex-1 p-2 md:p-4">
                  {loading && messages.length === 0 ? (
                    <div className="text-center text-muted-foreground py-8 text-sm">
                      Loading messages...
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="text-center text-muted-foreground py-8 text-xs md:text-sm">
                      No messages yet. Start the conversation!
                    </div>
                  ) : (
                    <div className="space-y-2 md:space-y-4">
                      {messages.map((message) => {
                        const isOwn = message.senderId === currentUserId;
                        return (
                          <div
                            key={message.id}
                            className={`flex gap-2 ${isOwn ? "justify-end" : "justify-start"}`}
                          >
                            {!isOwn && (
                              <Avatar className="h-8 w-8">
                                <AvatarImage src={message.senderAvatar} />
                                <AvatarFallback>
                                  {getInitials(message.senderName || "")}
                                </AvatarFallback>
                              </Avatar>
                            )}
                            <div
                              className={`max-w-[85%] md:max-w-[70%] rounded-lg p-2 md:p-3 text-sm ${
                                isOwn
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-muted"
                              }`}
                            >
                              {!isOwn && (
                                <p className="text-xs font-medium mb-1 opacity-70">
                                  {message.senderName}
                                </p>
                              )}
                              {message.messageType === 'gif' ? (
                                <img
                                  src={message.content}
                                  alt="GIF"
                                  className="max-w-full rounded"
                                  style={{ maxHeight: '200px' }}
                                />
                              ) : message.filePath ? (
                                <div className="space-y-2">
                                  {message.mimeType?.startsWith('image/') ? (
                                    <img
                                      src={`${API_BASE_URL.replace('/api', '')}${message.filePath}`}
                                      alt={message.fileName || "Image"}
                                      className="max-w-full rounded max-h-64 object-contain"
                                    />
                                  ) : (
                                    <>
                                      <div className="flex items-center gap-2">
                                        <Paperclip className="h-4 w-4" />
                                        <span className="text-sm">{message.fileName || "File"}</span>
                                      </div>
                                      <a
                                        href={`${API_BASE_URL.replace('/api', '')}${message.filePath}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-2 text-sm underline"
                                      >
                                        <Download className="h-4 w-4" />
                                        Download
                                      </a>
                                    </>
                                  )}
                                </div>
                              ) : (
                                <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                              )}
                              <p
                                className={`text-xs mt-1 ${
                                  isOwn ? "opacity-70" : "text-muted-foreground"
                                }`}
                              >
                                {format(new Date(message.createdAt), "HH:mm")}
                              </p>
                            </div>
                            {isOwn && (
                              <Avatar className="h-8 w-8">
                                <AvatarImage src={currentUser?.avatarUrl} />
                                <AvatarFallback>
                                  {getInitials(currentUser?.name || "")}
                                </AvatarFallback>
                              </Avatar>
                            )}
                          </div>
                        );
                      })}
                      <div ref={messagesEndRef} />
                    </div>
                  )}
                </ScrollArea>

                {/* Message Input */}
                <div className="border-t p-2 md:p-4 bg-muted/30 flex-shrink-0">
                  <div className="flex gap-1 md:gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      onChange={handleFileSelect}
                      accept="*/*"
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading || sending}
                      className="h-8 w-8 md:h-9 md:w-9 flex-shrink-0"
                    >
                      <Paperclip className="h-3.5 w-3.5 md:h-4 md:w-4" />
                    </Button>
                    <EmojiPicker onSelect={handleEmojiSelect} />
                    <GifPicker onSelect={handleGifSelect} />
                    <Input
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      onKeyPress={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage();
                        }
                      }}
                      placeholder="Write your message..."
                      disabled={sending || uploading}
                      className="flex-1 text-xs md:text-sm h-8 md:h-9"
                    />
                    <Button
                      onClick={() => handleSendMessage()}
                      disabled={(!messageText.trim() && !uploading) || sending || uploading}
                      size="sm"
                      className="h-8 md:h-9 px-2 md:px-3 text-xs md:text-sm"
                    >
                      {sending || uploading ? (
                        <span className="hidden md:inline">Sending...</span>
                      ) : (
                        <Send className="h-3.5 w-3.5 md:h-4 md:w-4" />
                      )}
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center text-muted-foreground">
                  <p className="font-medium mb-2">Select a conversation</p>
                  <p className="text-sm">Choose a user from the list to start chatting</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

