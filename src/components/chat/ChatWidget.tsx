import { useState, useEffect } from "react";
import { useApp } from "@/context/AppContext";
import { apiService } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MessageSquare } from "lucide-react";
import { ChatWindow } from "./ChatWindow";
import { Conversation } from "@/types";

export function ChatWidget() {
  const { isAuthenticated } = useApp();
  const [isOpen, setIsOpen] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const loadConversations = async () => {
    if (!isAuthenticated) return;
    
    try {
      setLoading(true);
      const data = await apiService.getConversations();
      setConversations(data);
      const totalUnread = data.reduce((sum: number, conv: Conversation) => sum + (conv.unreadCount || 0), 0);
      setUnreadCount(totalUnread);
    } catch (error: any) {
      console.error("Error loading conversations:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    
    // Load conversations on mount
    loadConversations();
    
    // Poll for new messages every 5 seconds
    const interval = setInterval(() => {
      loadConversations();
    }, 5000);
    
    return () => clearInterval(interval);
  }, [isAuthenticated]);

  // Don't show chat widget if not authenticated
  if (!isAuthenticated) {
    return null;
  }

  return (
    <>
      {/* Floating Chat Button - Hidden when chat window is open */}
      {!isOpen && (
        <div className="fixed bottom-4 right-4 md:bottom-6 md:right-6 z-[9999]">
          <Button
            onClick={() => setIsOpen(true)}
            size="lg"
            className="h-12 w-12 md:h-14 md:w-14 rounded-full shadow-lg hover:shadow-xl transition-all"
          >
            <MessageSquare className="h-6 w-6" />
            {unreadCount > 0 && (
              <Badge 
                variant="destructive" 
                className="absolute -top-1 -right-1 h-6 w-6 rounded-full flex items-center justify-center p-0 text-xs"
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </Badge>
            )}
          </Button>
        </div>
      )}

      {/* Chat Window */}
      {isOpen && (
        <ChatWindow
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          conversations={conversations}
          onConversationsUpdate={loadConversations}
        />
      )}
    </>
  );
}
