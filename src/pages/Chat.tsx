import { useState, useEffect, useRef } from "react";
import { useApp } from "@/context/AppContext";
import { apiService } from "@/lib/api";
import { API_BASE_URL } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, Paperclip, Download, X } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { Conversation, Message, User } from "@/types";
import { toast } from "sonner";

export default function Chat() {
  const { users, currentUserId } = useApp();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (selectedUser) {
      loadMessages(selectedUser.id);
      // Poll for new messages every 3 seconds
      const interval = setInterval(() => {
        loadMessages(selectedUser.id, true);
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [selectedUser]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const loadConversations = async () => {
    try {
      setLoading(true);
      const data = await apiService.getConversations();
      setConversations(data);
    } catch (error: any) {
      console.error("Error loading conversations:", error);
      toast.error("Failed to load conversations");
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (userId: string, silent = false) => {
    try {
      if (!silent) setLoading(true);
      const data = await apiService.getMessages(userId);
      setMessages(data.reverse()); // Reverse to show oldest first
      if (!silent) {
        loadConversations(); // Refresh conversations to update unread count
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

  const handleSelectUser = (user: User) => {
    setSelectedUser(user);
    setMessages([]);
  };

  const handleSendMessage = async () => {
    if ((!messageText.trim() && !uploading) || !selectedUser || sending) return;

    try {
      setSending(true);
      await apiService.sendMessage(selectedUser.id, messageText.trim());
      setMessageText("");
      await loadMessages(selectedUser.id, true);
      await loadConversations();
    } catch (error: any) {
      console.error("Error sending message:", error);
      toast.error("Failed to send message");
    } finally {
      setSending(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedUser) return;

    try {
      setUploading(true);
      const uploadResult = await apiService.uploadChatFile(file);
      
      // Send message with file
      await apiService.sendMessage(
        selectedUser.id,
        `📎 ${file.name}`,
        uploadResult.filePath,
        uploadResult.fileName,
        uploadResult.fileSize,
        uploadResult.mimeType
      );
      
      await loadMessages(selectedUser.id, true);
      await loadConversations();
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

  return (
    <div className="flex h-[calc(100vh-4rem)] gap-4 p-4">
      {/* Conversations List */}
      <Card className="w-80 flex-shrink-0">
        <CardHeader>
          <CardTitle>Messages</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[calc(100vh-8rem)]">
            <div className="p-2 border-b">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  // Show user selection dialog
                  const otherUsers = users.filter((u) => u.id !== currentUserId);
                  if (otherUsers.length > 0) {
                    // For now, just select the first available user
                    // In a full implementation, you'd show a modal/dialog
                    handleSelectUser(otherUsers[0]);
                  }
                }}
              >
                + New Conversation
              </Button>
            </div>
            {loading && conversations.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground">Loading...</div>
            ) : (
              <div className="divide-y">
                {conversations.map((conv) => {
                  const user = users.find((u) => u.id === conv.id);
                  if (!user) return null;
                  
                  return (
                    <button
                      key={conv.id}
                      onClick={() => handleSelectUser(user)}
                      className={`w-full p-4 text-left hover:bg-muted transition-colors ${
                        selectedUser?.id === conv.id ? "bg-muted" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarImage src={user.avatarUrl} />
                          <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <p className="font-medium truncate">{user.name}</p>
                            {conv.unreadCount > 0 && (
                              <Badge variant="default" className="ml-2">
                                {conv.unreadCount}
                              </Badge>
                            )}
                          </div>
                          {conv.lastMessage && (
                            <p className="text-sm text-muted-foreground truncate">
                              {conv.lastMessage}
                            </p>
                          )}
                          {conv.lastMessageTime && (
                            <p className="text-xs text-muted-foreground mt-1">
                              {formatDistanceToNow(new Date(conv.lastMessageTime), {
                                addSuffix: true,
                              })}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
                {/* Show all users for new conversations */}
                {users
                  .filter((u) => u.id !== currentUserId && !conversations.find((c) => c.id === u.id))
                  .map((user) => (
                    <button
                      key={user.id}
                      onClick={() => handleSelectUser(user)}
                      className={`w-full p-4 text-left hover:bg-muted transition-colors ${
                        selectedUser?.id === user.id ? "bg-muted" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarImage src={user.avatarUrl} />
                          <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{user.name}</p>
                          <p className="text-sm text-muted-foreground truncate">{user.email}</p>
                        </div>
                      </div>
                    </button>
                  ))}
              </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Chat Window */}
      <Card className="flex-1 flex flex-col">
        {selectedUser ? (
          <>
            <CardHeader className="border-b">
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarImage src={selectedUser.avatarUrl} />
                  <AvatarFallback>{getInitials(selectedUser.name)}</AvatarFallback>
                </Avatar>
                <div>
                  <CardTitle>{selectedUser.name}</CardTitle>
                  <p className="text-sm text-muted-foreground">{selectedUser.email}</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col p-0">
              <ScrollArea className="flex-1 p-4">
                {loading && messages.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    Loading messages...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    No messages yet. Start the conversation!
                  </div>
                ) : (
                  <div className="space-y-4">
                    {messages.map((message) => {
                      const isOwn = message.senderId === currentUserId;
                      return (
                        <div
                          key={message.id}
                          className={`flex gap-3 ${isOwn ? "justify-end" : "justify-start"}`}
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
                            className={`max-w-[70%] rounded-lg p-3 ${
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
                            {message.filePath ? (
                              <div className="space-y-2">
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
              <div className="border-t p-4">
                <div className="flex gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={handleFileSelect}
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading || sending}
                  >
                    <Paperclip className="h-4 w-4" />
                  </Button>
                  <Input
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder="Type a message..."
                    disabled={sending || uploading}
                    className="flex-1"
                  />
                  <Button
                    onClick={handleSendMessage}
                    disabled={(!messageText.trim() && !uploading) || sending || uploading}
                  >
                    {sending || uploading ? (
                      "Sending..."
                    ) : (
                      <>
                        <Send className="h-4 w-4 mr-2" />
                        Send
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center text-muted-foreground">
              <p className="text-lg font-medium mb-2">Select a conversation</p>
              <p className="text-sm">Choose a user from the list to start chatting</p>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

